import express from 'express';
import prisma from '../config/db.ts';
import { authenticate, authorize } from '../middleware/auth.ts';

const router = express.Router();

// ── Dashboard overview stats ──────────────────────────────────────────────────
router.get('/overview', authenticate, authorize(['ADMIN']), async (req: any, res) => {
  try {
    const orgId = req.user.orgId;

    const [totalArticles, publishedArticles, draftArticles, totalCategories, totalUsers, totalViews] =
      await Promise.all([
        prisma.article.count({ where: { organizationId: orgId, isDeleted: false } }),
        prisma.article.count({ where: { organizationId: orgId, isDeleted: false, status: 'PUBLISHED' } }),
        prisma.article.count({ where: { organizationId: orgId, isDeleted: false, status: 'DRAFT' } }),
        prisma.category.count({ where: { organizationId: orgId, isDeleted: false } }),
        prisma.user.count({ where: { organizationId: orgId, isDeleted: false } }),
        prisma.article.aggregate({
          where: { organizationId: orgId, isDeleted: false },
          _sum: { views: true }
        })
      ]);

    res.json({
      totalArticles,
      publishedArticles,
      draftArticles,
      totalCategories,
      totalUsers,
      totalViews: totalViews._sum.views ?? 0
    });
  } catch (error: any) {
    console.error('[Analytics Overview Error]', error.message);
    res.status(500).json({ message: 'Failed to fetch analytics' });
  }
});

// ── Top articles by views ─────────────────────────────────────────────────────
router.get('/top-articles', authenticate, authorize(['ADMIN']), async (req: any, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit as string) || 10, 50);

    const articles = await prisma.article.findMany({
      where: { organizationId: req.user.orgId, isDeleted: false },
      select: {
        id: true,
        title: true,
        views: true,
        status: true,
        updatedAt: true,
        category: { select: { name: true } },
        author: { select: { firstName: true, lastName: true } }
      },
      orderBy: { views: 'desc' },
      take: limit
    });

    res.json(articles);
  } catch (error: any) {
    console.error('[Top Articles Error]', error.message);
    res.status(500).json({ message: 'Failed to fetch top articles' });
  }
});

// ── Search trends from SearchLog ──────────────────────────────────────────────
router.get('/search-trends', authenticate, authorize(['ADMIN']), async (req: any, res) => {
  try {
    const orgId = req.user.orgId;
    const days = parseInt(req.query.days as string) || 7;
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    // Total searches and no-result searches
    const [totalSearches, noResultSearches] = await Promise.all([
      prisma.searchLog.count({
        where: { organizationId: orgId, createdAt: { gte: since } }
      }),
      prisma.searchLog.count({
        where: { organizationId: orgId, createdAt: { gte: since }, resultsCount: 0 }
      })
    ]);

    // Top search queries (grouped)
    const topQueries = await prisma.searchLog.groupBy({
      by: ['query'],
      where: { organizationId: orgId, createdAt: { gte: since } },
      _count: { query: true },
      _avg: { resultsCount: true },
      orderBy: { _count: { query: 'desc' } },
      take: 20
    });

    // Daily breakdown
    const logs = await prisma.searchLog.findMany({
      where: { organizationId: orgId, createdAt: { gte: since } },
      select: { createdAt: true, resultsCount: true }
    });

    const dailyMap: Record<string, { total: number; noResults: number }> = {};
    logs.forEach((log) => {
      const day = log.createdAt.toISOString().split('T')[0];
      if (!dailyMap[day]) dailyMap[day] = { total: 0, noResults: 0 };
      dailyMap[day].total += 1;
      if (log.resultsCount === 0) dailyMap[day].noResults += 1;
    });

    const dailyBreakdown = Object.entries(dailyMap)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, data]) => ({
        date,
        total: data.total,
        success: data.total - data.noResults,
        noResults: data.noResults,
        successRate: data.total > 0 ? Math.round(((data.total - data.noResults) / data.total) * 100) : 0
      }));

    res.json({
      totalSearches,
      noResultSearches,
      successRate: totalSearches > 0
        ? Math.round(((totalSearches - noResultSearches) / totalSearches) * 100)
        : 100,
      topQueries: topQueries.map((q) => ({
        query: q.query,
        count: q._count.query,
        avgResults: Math.round(q._avg.resultsCount ?? 0)
      })),
      dailyBreakdown
    });
  } catch (error: any) {
    console.error('[Search Trends Error]', error.message);
    res.status(500).json({ message: 'Failed to fetch search trends' });
  }
});

// ── Log a search query ────────────────────────────────────────────────────────
router.post('/search-log', authenticate, async (req: any, res) => {
  const { query, resultsCount } = req.body;
  if (!query?.trim()) return res.status(400).json({ message: 'Query is required' });

  try {
    await prisma.searchLog.create({
      data: {
        query: query.trim().toLowerCase().slice(0, 200),
        resultsCount: resultsCount ?? 0,
        userId: req.user.id,
        organizationId: req.user.orgId
      }
    });
    res.status(201).json({ message: 'Search logged' });
  } catch (error: any) {
    // Non-critical — log silently, don't break search UX
    console.error('[Search Log Error]', error.message);
    res.status(201).json({ message: 'ok' });
  }
});

export default router;
