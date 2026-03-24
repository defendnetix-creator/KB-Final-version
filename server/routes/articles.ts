import express from 'express';
import zlib from 'zlib';
import prisma from '../config/db.ts';
import { authenticate, authorize } from '../middleware/auth.ts';

const router = express.Router();

// ── Content compression ───────────────────────────────────────────────────────
const COMPRESS_PREFIX = 'c1:';

function compressContent(content: string): string {
  const compressed = zlib.deflateSync(Buffer.from(content, 'utf8'));
  return COMPRESS_PREFIX + compressed.toString('base64');
}

function decompressContent(stored: string): string {
  if (!stored.startsWith(COMPRESS_PREFIX)) return stored;
  try {
    const buf = Buffer.from(stored.slice(COMPRESS_PREFIX.length), 'base64');
    return zlib.inflateSync(buf).toString('utf8');
  } catch {
    return stored;
  }
}

function decompressArticle<T extends { content: string }>(article: T): T {
  return { ...article, content: decompressContent(article.content) };
}

// ── Get all articles ──────────────────────────────────────────────────────────
router.get('/', authenticate, async (req: any, res) => {
  const { search, categoryId, tag, status, limit } = req.query;
  try {
    const where: any = {
      organizationId: req.user.orgId,
      isDeleted: false
    };

    if (categoryId) where.categoryId = categoryId;
    if (status) where.status = status;

    if (tag) {
      where.tags = { some: { name: tag } };
    }

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { category: { name: { contains: search, mode: 'insensitive' } } }
      ];
    }

    const articles = await prisma.article.findMany({
      where,
      include: {
        category: true,
        tags: true,
        author: {
          select: { firstName: true, lastName: true }
        }
      },
      orderBy: { updatedAt: 'desc' },
      ...(limit ? { take: parseInt(limit as string) } : {})
    });

    res.json(articles.map(decompressArticle));
  } catch (error: any) {
    console.error('Error fetching articles:', error.message);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ── Get single article (increment views) ──────────────────────────────────────
router.get('/:id', authenticate, async (req: any, res) => {
  try {
    const article = await prisma.article.findFirst({
      where: {
        id: req.params.id,
        organizationId: req.user.orgId,
        isDeleted: false
      },
      include: {
        category: true,
        tags: true,
        author: {
          select: { firstName: true, lastName: true }
        }
      }
    });
    if (!article) return res.status(404).json({ message: 'Article not found' });

    // Increment view count (fire-and-forget)
    prisma.article.update({
      where: { id: article.id },
      data: { views: { increment: 1 } }
    }).catch(() => {});

    res.json(decompressArticle(article));
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// ── Create article ────────────────────────────────────────────────────────────
router.post('/', authenticate, authorize(['ADMIN']), async (req: any, res) => {
  const { title, content, categoryId, status, tagIds } = req.body;

  if (!req.user.orgId) {
    return res.status(400).json({ message: 'User session missing organization context' });
  }

  try {
    const article = await prisma.article.create({
      data: {
        title,
        content: compressContent(content),
        categoryId,
        status: status || 'PUBLISHED',
        authorId: req.user.id,
        organizationId: req.user.orgId,
        ...(tagIds?.length ? { tags: { connect: tagIds.map((id: string) => ({ id })) } } : {})
      },
      include: { tags: true }
    });
    res.json(decompressArticle(article));
  } catch (error: any) {
    console.error('Error creating article:', error.message);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ── Update article (auto-version before save) ─────────────────────────────────
router.put('/:id', authenticate, authorize(['ADMIN']), async (req: any, res) => {
  const { title, content, categoryId, status, tagIds } = req.body;
  try {
    // Save current state as a version snapshot before updating
    const current = await prisma.article.findUnique({ where: { id: req.params.id } });
    if (current) {
      const latestVersion = await prisma.articleVersion.findFirst({
        where: { articleId: current.id },
        orderBy: { version: 'desc' }
      });
      const nextVersion = (latestVersion?.version ?? 0) + 1;

      await prisma.articleVersion.create({
        data: {
          articleId: current.id,
          title: current.title,
          content: current.content, // store compressed
          editedBy: req.user.id,
          version: nextVersion
        }
      });
    }

    const article = await prisma.article.update({
      where: { id: req.params.id },
      data: {
        title,
        content: content !== undefined ? compressContent(content) : undefined,
        categoryId,
        status,
        ...(Array.isArray(tagIds) ? { tags: { set: tagIds.map((id: string) => ({ id })) } } : {})
      },
      include: { tags: true }
    });
    res.json(decompressArticle(article));
  } catch (error: any) {
    console.error('Error updating article:', error.message);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ── Delete article (soft delete) ──────────────────────────────────────────────
router.delete('/:id', authenticate, authorize(['ADMIN']), async (req: any, res) => {
  try {
    await prisma.article.update({
      where: { id: req.params.id },
      data: { isDeleted: true }
    });
    res.json({ message: 'Article deleted' });
  } catch (error: any) {
    console.error('Error deleting article:', error.message);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

export default router;
