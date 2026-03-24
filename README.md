<div align="center">

# 🏢 Enterprise Knowledge Base

**A production-ready, multi-tenant SaaS knowledge management platform for internal IT documentation.**

Built with React 19 · Express · Prisma · Supabase PostgreSQL · Tailwind CSS v4

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy)

</div>

---

## 📋 Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [Features](#features)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Database Setup](#database-setup)
- [Deployment (Render.com — Free 24/7)](#deployment)
- [Folder Structure](#folder-structure)
- [API Reference](#api-reference)
- [Scaling Guide](#scaling-guide)
- [Troubleshooting](#troubleshooting)

---

## Overview

Enterprise Knowledge Base is a full-stack SaaS application designed for internal office teams to create, organize, search, and manage IT documentation. It supports **10,000+ articles** with compressed storage, full-text search, role-based access, article versioning, tagging, and real-time analytics.

### Key Capabilities

| Capability | Description |
|---|---|
| 🔐 **Multi-tenant Auth** | JWT + Supabase Auth with Admin/User roles |
| 📝 **Rich Text Editor** | Quill WYSIWYG editor for article creation |
| 🏷️ **Tags & Categories** | Flexible categorization with multi-tag support |
| 📊 **Analytics Dashboard** | Real-time view counts, search trends, user activity |
| 🔄 **Version Control** | Full article history with one-click restore |
| 🗜️ **Content Compression** | Zlib compression for 60-80% storage savings |
| 🌙 **Dark Mode** | System-aware or manual theme switching |
| 🚀 **Free Deployment** | Runs 24/7 on Render.com free tier |

---

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                    Render.com                       │
│  ┌───────────────────────────────────────────────┐  │
│  │          Node.js Web Service (Free)           │  │
│  │  ┌─────────────────┬─────────────────────┐    │  │
│  │  │  Express API     │  Vite Static Build  │    │  │
│  │  │  /api/*          │  index.html + JS/CSS│    │  │
│  │  └────────┬─────────┴─────────────────────┘    │  │
│  └───────────┼────────────────────────────────────┘  │
└──────────────┼────────────────────────────────────────┘
               │
      ┌────────▼────────┐
      │   Supabase       │
      │  ┌─────────────┐ │
      │  │ PostgreSQL   │ │  ← 500 MB free (10K+ articles)
      │  │ (500 MB)     │ │
      │  ├─────────────┤ │
      │  │ Auth (OAuth) │ │  ← Google sign-in
      │  ├─────────────┤ │
      │  │ Storage      │ │  ← 1 GB free (images)
      │  └─────────────┘ │
      └──────────────────┘
```

**Single-service architecture**: Express serves both the API and the Vite-built static frontend. This keeps deployment simple and within Render's free-tier limits (1 web service, 750 hrs/month).

---

## Tech Stack

| Layer | Technology | Why |
|---|---|---|
| **Frontend** | React 19, Vite 6, Tailwind CSS v4 | Fast builds, modern React features, utility-first CSS |
| **Animations** | Framer Motion | Smooth, declarative UI animations |
| **Icons** | Lucide React | Tree-shakable, consistent icon set |
| **Rich Text** | React Quill | Battle-tested WYSIWYG editor |
| **Backend** | Express 4, TypeScript, tsx | Minimal overhead, type-safe, fast dev restart |
| **ORM** | Prisma 6 | Type-safe queries, auto-generated client, easy migrations |
| **Database** | Supabase PostgreSQL | Free 500 MB, managed, built-in auth |
| **Auth** | JWT + Supabase Auth | Dual auth: local passwords + Google OAuth |
| **Security** | Helmet, CORS, bcrypt, rate-limit | Production-grade request protection |
| **Compression** | zlib (deflate) | 60-80% reduction in article storage size |
| **Deployment** | Render.com | Free tier, auto-deploy from GitHub, health checks |

---

## Features

### Admin Portal
- **Dashboard** — System overview with storage gauge, content stats, activity feed
- **Article Management** — Create, edit, preview, delete articles with rich-text editor
- **Category Management** — Organize articles into categories with icons
- **Tag Management** — Create tags, assign multiple tags per article
- **User Management** — Toggle roles (Admin/User), suspend/reactivate, delete accounts
- **Analytics** — Top articles by views, search trends, daily breakdowns (real data)
- **Version History** — View all edits, compare versions, restore previous state
- **Settings** — Profile, organization, notifications, security, theme, storage

### User Portal
- **Search** — Debounced search across article titles and categories
- **Browse** — Category-based navigation with article counts
- **Article View** — Full rich-text rendering with author info, date, feedback buttons
- **Dark Mode** — Light/dark/system theme with flash prevention

---

## Getting Started

### Prerequisites
- **Node.js** ≥ 20.0.0
- **npm** ≥ 9
- A **Supabase** project (free at [supabase.com](https://supabase.com))

### Local Development

```bash
# 1. Clone the repository
git clone https://github.com/YOUR_USERNAME/enterprise-knowledge-base.git
cd enterprise-knowledge-base

# 2. Install dependencies
npm install

# 3. Configure environment variables
cp .env.example .env
# Edit .env with your Supabase credentials (see Environment Variables below)

# 4. Push the database schema
npx prisma db push

# 5. Generate the Prisma client
npx prisma generate

# 6. Start the development server
npm run dev
# → Open http://localhost:3000

# 7. Seed initial data (first run only)
# POST http://localhost:3000/api/auth/seed
# This creates: admin@kb.com / password123 and user@kb.com / password123
```

---

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | ✅ | Supabase PostgreSQL connection string |
| `JWT_SECRET` | ✅ | Secret for signing local JWTs (min 32 chars) |
| `JWT_REFRESH_SECRET` | ✅ | Secret for refresh tokens |
| `VITE_SUPABASE_URL` | ✅ | Supabase project URL (starts with `https://`) |
| `VITE_SUPABASE_ANON_KEY` | ✅ | Supabase anonymous/public key |
| `SUPABASE_JWT_SECRET` | ✅ | Supabase JWT secret (Settings → API) |
| `PORT` | ❌ | Server port (default: `3000`) |
| `NODE_ENV` | ❌ | `development` or `production` |
| `CORS_ORIGIN` | ❌ | Allowed CORS origin (default: `*`) |

**Generate JWT secrets:**
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

---

## Database Setup

### Schema Overview

```
Organization (1) ──→ (n) User
Organization (1) ──→ (n) Category
Organization (1) ──→ (n) Article
Organization (1) ──→ (n) Tag
Organization (1) ──→ (n) SearchLog

Article (n) ←──→ (n) Tag          (many-to-many)
Article (1) ──→ (n) ArticleVersion (version history)
User    (1) ──→ (n) ArticleVersion (who edited)
```

**6 Models:**

| Model | Purpose | Key Fields |
|---|---|---|
| `Organization` | Multi-tenant container | `name`, `slug` |
| `User` | Authentication & authorship | `email`, `password`, `role`, `status` |
| `Category` | Article grouping | `name`, `description`, `icon` |
| `Article` | Knowledge base content | `title`, `content` (compressed), `views`, `status` |
| `Tag` | Flexible labeling | `name` (unique per org) |
| `ArticleVersion` | Edit history | `title`, `content`, `version`, `editedBy` |
| `SearchLog` | Search analytics | `query`, `resultsCount`, `userId` |

### Performance Indexes

| Index | Purpose |
|---|---|
| `Article(organizationId, isDeleted, updatedAt)` | Fast article listing |
| `Article(organizationId, categoryId)` | Category filtering |
| `Category(organizationId, isDeleted)` | Category listing |
| `User(organizationId, status)` | User management |
| `ArticleVersion(articleId, version)` | Version lookup |
| `SearchLog(organizationId, createdAt)` | Analytics time-range queries |
| `Tag(name, organizationId)` UNIQUE | Prevent duplicate tags |

### Storage Strategy

Articles use **zlib deflate compression** before storage:
- Average HTML article: ~15 KB → compressed: ~4 KB
- 500 MB database → **~50,000+ articles** with compression
- Prefix `c1:` marks compressed content for backward compatibility

### Migrations

```bash
# Development: push schema changes directly
npx prisma db push

# Production: use migrations for safety
npx prisma migrate dev --name your_migration_name
npx prisma migrate deploy  # on production server
```

---

## Deployment

### Render.com (Recommended — Free 24/7)

**Step 1: Push to GitHub**
```bash
git init
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/YOUR_USERNAME/enterprise-knowledge-base.git
git push -u origin main
```

**Step 2: Create Render Web Service**
1. Go to [render.com](https://render.com) → **Dashboard** → **New** → **Web Service**
2. Connect your GitHub repo
3. Configure:
   - **Name**: `enterprise-kb`
   - **Runtime**: Node
   - **Build Command**: `npm install && npx prisma generate && npm run build`
   - **Start Command**: `npm start`
   - **Plan**: Free
   - **Health Check Path**: `/api/health`

**Step 3: Set Environment Variables**

In the Render dashboard, add all variables from the [Environment Variables](#environment-variables) section. Set `NODE_ENV=production`.

**Step 4: Deploy**

Render auto-deploys on every push to `main`. First deploy takes ~3 minutes.

> **Note**: The `render.yaml` Blueprint file is included for automated setup. Go to Render → **New** → **Blueprint** → connect repo.

### Supabase Setup

1. Create a free project at [supabase.com](https://supabase.com)
2. Go to **Settings → Database** → copy the **Connection String** for `DATABASE_URL`
3. Go to **Settings → API** → copy:
   - **Project URL** → `VITE_SUPABASE_URL`
   - **anon public** key → `VITE_SUPABASE_ANON_KEY`
   - **JWT Secret** → `SUPABASE_JWT_SECRET`
4. *(Optional)* Enable Google OAuth in **Authentication → Providers**

---

## Folder Structure

```
enterprise-knowledge-base/
├── prisma/
│   ├── schema.prisma          # Database schema (6 models, indexes)
│   └── seed.ts                # Database seeder
├── server/
│   ├── config/
│   │   └── db.ts              # Prisma client singleton
│   ├── middleware/
│   │   └── auth.ts            # JWT auth + role-based access
│   └── routes/
│       ├── auth.ts            # Login, signup, profile
│       ├── articles.ts        # CRUD + compression + versioning
│       ├── categories.ts      # CRUD + article counts
│       ├── users.ts           # Admin user management
│       ├── versions.ts        # Article version history
│       ├── tags.ts            # Tag CRUD + article tagging
│       └── analytics.ts       # Dashboard stats, search trends
├── src/
│   ├── app/
│   │   ├── layouts/           # AdminLayout, UserLayout
│   │   ├── router.tsx         # Route config (protected + public)
│   │   ├── ProtectedRoute.tsx # Auth + role guard
│   │   └── PublicRoute.tsx    # Redirect if authenticated
│   ├── components/            # Shared UI (modals, forms, nav)
│   ├── context/
│   │   └── AuthContext.tsx    # Auth state management
│   ├── features/
│   │   ├── admin/             # 6 admin pages
│   │   └── user/              # 3 user pages
│   ├── pages/
│   │   ├── SignIn.tsx
│   │   └── SignUp.tsx
│   └── services/
│       ├── apiClient.ts       # Axios instance with interceptors
│       └── cache.ts           # In-memory API cache (2-min TTL)
├── server.ts                  # Express entry point
├── render.yaml                # Render.com deployment blueprint
├── package.json
├── vite.config.ts
└── tsconfig.json
```

---

## API Reference

All endpoints are prefixed with `/api`.

### Authentication
| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/auth/login` | ❌ | Email/password login |
| POST | `/auth/signup` | ❌ | Create account or claim Supabase account |
| POST | `/auth/seed` | ❌ | Seed default admin/user (dev only) |
| PATCH | `/auth/profile` | ✅ | Update display name |
| GET | `/auth/me` | ✅ | Get current user |

### Articles
| Method | Path | Auth | Role | Description |
|---|---|---|---|---|
| GET | `/articles` | ✅ | Any | List articles (filter: search, categoryId, tag, status) |
| GET | `/articles/:id` | ✅ | Any | Get article (increments views) |
| POST | `/articles` | ✅ | ADMIN | Create article |
| PUT | `/articles/:id` | ✅ | ADMIN | Update article (auto-versions) |
| DELETE | `/articles/:id` | ✅ | ADMIN | Soft delete |

### Categories
| Method | Path | Auth | Role | Description |
|---|---|---|---|---|
| GET | `/categories` | ✅ | Any | List with article counts |
| POST | `/categories` | ✅ | ADMIN | Create category |
| PUT | `/categories/:id` | ✅ | ADMIN | Update category |
| DELETE | `/categories/:id` | ✅ | ADMIN | Soft delete |

### Tags
| Method | Path | Auth | Role | Description |
|---|---|---|---|---|
| GET | `/tags` | ✅ | Any | List all tags |
| POST | `/tags` | ✅ | ADMIN | Create tag |
| DELETE | `/tags/:id` | ✅ | ADMIN | Delete tag |
| POST | `/tags/article/:id` | ✅ | ADMIN | Set tags on article |

### Versions
| Method | Path | Auth | Role | Description |
|---|---|---|---|---|
| GET | `/versions/:articleId` | ✅ | Any | Version history |
| GET | `/versions/:articleId/:version` | ✅ | Any | Specific version |
| POST | `/versions/:articleId/restore/:version` | ✅ | ADMIN | Restore to version |

### Analytics
| Method | Path | Auth | Role | Description |
|---|---|---|---|---|
| GET | `/analytics/overview` | ✅ | ADMIN | Dashboard stats |
| GET | `/analytics/top-articles` | ✅ | ADMIN | Top articles by views |
| GET | `/analytics/search-trends` | ✅ | ADMIN | Search query analytics |
| POST | `/analytics/search-log` | ✅ | Any | Log a search query |

### System
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/health` | ❌ | Health check (DB connectivity) |
| GET | `/storage` | ✅ ADMIN | Real database storage stats |

---

## Scaling Guide

### When to Scale

| Metric | Current Capacity | When to Upgrade |
|---|---|---|
| Articles | ~50,000 (with compression) | Approaching 400 MB DB |
| Concurrent users | ~50 | Response times > 2s |
| Storage | 500 MB (Supabase free) | Approaching 80% usage |

### How to Scale

1. **Database**: Upgrade Supabase to Pro plan ($25/mo, 8 GB) — no code changes needed
2. **Server**: Upgrade Render to Starter plan ($7/mo) — removes sleep behavior
3. **Search**: Add PostgreSQL full-text search with `tsvector` column + GIN index
4. **Caching**: Add Redis (Upstash free tier) for API response caching
5. **CDN**: Put Cloudflare (free) in front for static asset caching
6. **Images**: Already uses Supabase Storage (1 GB free), upgrade to Pro for more

### Database Optimization Checklist

- [x] Composite indexes on all major query paths
- [x] Content compression (60-80% savings)
- [x] Soft deletes with indexed `isDeleted` flag
- [x] View count as integer column (not separate table)
- [x] Search logs for analytics (not real-time search)
- [ ] Add `tsvector` column for full-text search (future)
- [ ] Connection pooling via PgBouncer (Supabase built-in)

---

## Troubleshooting

### Common Issues

| Problem | Solution |
|---|---|
| `FATAL: Tenant or user not found` | Use the **direct connection string** from Supabase (not the pooler). Check Settings → Database → Connection String. |
| `Prisma Client not generated` | Run `npx prisma generate` after `npm install` |
| Articles show garbled text | Content is compressed. Make sure you're reading through the API, not directly from DB. |
| Render deploy fails | Check Build Command: `npm install && npx prisma generate && npm run build` |
| Health check fails | Verify `DATABASE_URL` env var is set in Render dashboard |
| Dark mode flash on load | The inline script in `index.html` handles this. Don't remove it. |
| Google OAuth not working | Enable Google provider in Supabase → Authentication → Providers |

### Useful Commands

```bash
# Check database connection
npx prisma db pull

# Reset database (⚠ destructive)
npx prisma db push --force-reset

# View database in browser
npx prisma studio

# Type check without building
npx tsc --noEmit

# Check Prisma schema validity
npx prisma validate
```

---

## Maintenance

### Regular Tasks
- **Weekly**: Check `/api/storage` endpoint for database usage
- **Monthly**: Review `/api/analytics/search-trends` for content gaps
- **Quarterly**: Archive old versions, review suspended users

### Backup Strategy
Supabase provides daily automatic backups on all plans. For additional safety:
```bash
# Manual backup via pg_dump
pg_dump $DATABASE_URL > backup_$(date +%Y%m%d).sql
```

---

## License

This project is proprietary software for internal use. All rights reserved.

---

<div align="center">
  <sub>Built with ❤️ for enterprise IT teams</sub>
</div>
