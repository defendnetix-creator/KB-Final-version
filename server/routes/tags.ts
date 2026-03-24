import express from 'express';
import prisma from '../config/db.ts';
import { authenticate, authorize } from '../middleware/auth.ts';

const router = express.Router();

// Get all tags for the organization
router.get('/', authenticate, async (req: any, res) => {
  try {
    const tags = await prisma.tag.findMany({
      where: { organizationId: req.user.orgId },
      include: { _count: { select: { articles: true } } },
      orderBy: { name: 'asc' }
    });
    res.json(tags);
  } catch (error: any) {
    console.error('[Tags Error]', error.message);
    res.status(500).json({ message: 'Failed to fetch tags' });
  }
});

// Create a new tag
router.post('/', authenticate, authorize(['ADMIN']), async (req: any, res) => {
  const { name } = req.body;
  if (!name?.trim()) return res.status(400).json({ message: 'Tag name is required' });

  try {
    const tag = await prisma.tag.create({
      data: {
        name: name.trim().toLowerCase(),
        organizationId: req.user.orgId
      }
    });
    res.status(201).json(tag);
  } catch (error: any) {
    if (error.code === 'P2002') {
      return res.status(409).json({ message: 'Tag already exists' });
    }
    console.error('[Tag Create Error]', error.message);
    res.status(500).json({ message: 'Failed to create tag' });
  }
});

// Delete a tag
router.delete('/:id', authenticate, authorize(['ADMIN']), async (req: any, res) => {
  try {
    await prisma.tag.delete({ where: { id: req.params.id } });
    res.json({ message: 'Tag deleted' });
  } catch (error: any) {
    console.error('[Tag Delete Error]', error.message);
    res.status(500).json({ message: 'Failed to delete tag' });
  }
});

// Update tags on an article (replace all tags)
router.post('/article/:articleId', authenticate, authorize(['ADMIN']), async (req: any, res) => {
  const { tagIds } = req.body; // string[]
  if (!Array.isArray(tagIds)) return res.status(400).json({ message: 'tagIds must be an array' });

  try {
    const article = await prisma.article.update({
      where: { id: req.params.articleId },
      data: {
        tags: {
          set: tagIds.map((id: string) => ({ id }))
        }
      },
      include: { tags: true }
    });
    res.json(article);
  } catch (error: any) {
    console.error('[Tag Article Error]', error.message);
    res.status(500).json({ message: 'Failed to update article tags' });
  }
});

export default router;
