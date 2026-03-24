import dotenv from "dotenv";
import { fileURLToPath } from "url";
import path from "path";

// Load .env relative to this file's location (project root)
const __rootDir = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__rootDir, ".env") });

import express from "express";
import { createServer as createViteServer } from "vite";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import zlib from "zlib";
import authRoutes from "./server/routes/auth.ts";
import articleRoutes from "./server/routes/articles.ts";
import categoryRoutes from "./server/routes/categories.ts";
import userRoutes from "./server/routes/users.ts";
import versionRoutes from "./server/routes/versions.ts";
import tagRoutes from "./server/routes/tags.ts";
import analyticsRoutes from "./server/routes/analytics.ts";
import prisma from "./server/config/db.ts";
import { authenticate, authorize } from "./server/middleware/auth.ts";

if (!process.env.DATABASE_URL) {
  console.warn("⚠️ WARNING: DATABASE_URL is not set. Database features will not work.");
}

async function seedDefaultCategories() {
  try {
    const organizations = await prisma.organization.findMany();
    
    if (organizations.length === 0) {
      console.log("🌱 Creating default organization for seeding...");
      const org = await prisma.organization.create({
        data: {
          name: "Enterprise Corp",
          slug: "enterprise-corp"
        }
      });
      organizations.push(org);
    }

    console.log(`🌱 Checking for default categories across ${organizations.length} organizations...`);
    const defaultCategories = [
      { name: "Servers", description: "On-premise hardware, virtual machines, and server management.", icon: "server" },
      { name: "Networking", description: "VPN, Switch configurations, WLAN, and internal network guides.", icon: "network" },
      { name: "Office 365", description: "Exchange Online, Teams, SharePoint, and Entra ID management.", icon: "cloud" },
      { name: "Hardware", description: "Asset tracking, peripheral troubleshooting, and hardware support.", icon: "hard-drive" },
      { name: "Security", description: "Threat mitigation protocols, compliance standards, and security audits.", icon: "security" },
      { name: "Mobile Devices", description: "Legacy documentation for enterprise mobile device management.", icon: "mobile" }
    ];

    for (const org of organizations) {
      for (const cat of defaultCategories) {
        const existing = await prisma.category.findFirst({
          where: { name: cat.name, organizationId: org.id }
        });

        if (!existing) {
          await prisma.category.create({
            data: {
              ...cat,
              organizationId: org.id
            }
          });
          console.log(`✅ Seeded category: ${cat.name} for org ${org.name}`);
        }
      }
    }
    console.log("✅ Category check complete.");
  } catch (err) {
    console.error("❌ Failed to seed categories:", err);
  }
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = parseInt(process.env.PORT || '3000', 10);

  // Security & Logging Middleware
  app.use(helmet({
    contentSecurityPolicy: false, // Disable CSP for Vite dev server compatibility
  }));
  app.use(cors());
  app.use(morgan('dev'));
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  app.use('/api', (req, res, next) => {
    const ae = req.headers['accept-encoding'] || '';
    if (!ae.includes('gzip')) return next();

    const originalJson = res.json.bind(res);
    res.json = (body: any) => {
      const buf = Buffer.from(JSON.stringify(body));
      zlib.gzip(buf, (err, compressed) => {
        if (err) {
          return originalJson(body);
        }
        res.set({
          'Content-Encoding': 'gzip',
          'Content-Type': 'application/json',
          'Content-Length': compressed.length,
        });
        res.end(compressed);
      });
      return res;
    };

    next();
  });

  // API Routes
  app.get("/api/health", async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ 
        status: "ok", 
        database: "connected",
        timestamp: new Date().toISOString() 
      });
    } catch (err: any) {
      res.status(500).json({ 
        status: "error", 
        database: "disconnected",
        error: err.message,
        timestamp: new Date().toISOString() 
      });
    }
  });

  // Storage stats endpoint — queries real Supabase PostgreSQL DB size
  app.get("/api/storage", authenticate, authorize(["ADMIN"]), async (_req: any, res) => {
    try {
      const [dbResult, articleResult] = await Promise.all([
        prisma.$queryRaw<[{ size_bytes: bigint }]>`
          SELECT pg_database_size(current_database()) AS size_bytes
        `,
        prisma.$queryRaw<[{ avg_bytes: number | null }]>`
          SELECT AVG(COALESCE(octet_length(content), 0))::float AS avg_bytes
          FROM "Article"
          WHERE "isDeleted" = false
        `,
      ]);

      const usedBytes       = Number(dbResult[0].size_bytes);
      const TOTAL_BYTES     = 500 * 1024 * 1024; // 500 MB – Supabase Free tier
      const availableBytes  = Math.max(0, TOTAL_BYTES - usedBytes);
      const percentUsed     = Math.min(100, parseFloat(((usedBytes / TOTAL_BYTES) * 100).toFixed(1)));
      const avgArticleBytes = articleResult[0].avg_bytes ?? 5 * 1024; // fallback 5 KB
      const estimatedArticlesRemaining =
        avgArticleBytes > 0 ? Math.floor(availableBytes / avgArticleBytes) : 0;

      res.json({
        usedBytes,
        totalBytes: TOTAL_BYTES,
        availableBytes,
        percentUsed,
        avgArticleSizeBytes: Math.round(avgArticleBytes),
        estimatedArticlesRemaining,
        plan: "Supabase Free Tier",
      });
    } catch (err: any) {
      console.error("[Storage Error]", err.message);
      res.status(500).json({ message: "Failed to fetch storage info", detail: err.message });
    }
  });

  app.use("/api/auth", authRoutes);
  app.use("/api/articles", articleRoutes);
  app.use("/api/categories", categoryRoutes);
  app.use("/api/users", userRoutes);
  app.use("/api/versions", versionRoutes);
  app.use("/api/tags", tagRoutes);
  app.use("/api/analytics", analyticsRoutes);

  // Test Database Connection
  try {
    await prisma.$connect();
    console.log("✅ Database connection established successfully.");
  } catch (dbErr: any) {
    console.error("❌ Database connection failed:", dbErr.message);
    // Don't exit, but log clearly
  }

  await seedDefaultCategories();

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Serve static files in production
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
});
