import express from 'express';
import prisma from '../config/db.ts';
import { authenticate, authorize } from '../middleware/auth.ts';
import zlib from 'zlib';

const router = express.Router();

const COMPRESS_PREFIX = 'c1:';

function decompressContent(stored: string): string {
  if (!stored.startsWith(COMPRESS_PREFIX)) return stored;
  try {
    const buf = Buffer.from(stored.slice(COMPRESS_PREFIX.length), 'base64');
    return zlib.inflateSync(buf).toString('utf8');
  } catch {
    return stored;
  }
}

// Get version history for an article
router.get('/:articleId', authenticate, async (req: any, res) => {
  try {
    const versions = await prisma.articleVersion.findMany({
      where: { articleId: req.params.articleId },
      include: {
        editor: { select: { firstName: true, lastName: true, email: true } }
      },
      orderBy: { version: 'desc' }
    });
    res.json(versions);
  } catch (error: any) {
    console.error('[Versions Error]', error.message);
    res.status(500).json({ message: 'Failed to fetch version history' });
  }
});

// Get a specific version snapshot
router.get('/:articleId/:version', authenticate, async (req: any, res) => {
  try {
    const version = await prisma.articleVersion.findFirst({
      where: {
        articleId: req.params.articleId,
        version: parseInt(req.params.version)
      },
      include: {
        editor: { select: { firstName: true, lastName: true, email: true } }
      }
    });
    if (!version) return res.status(404).json({ message: 'Version not found' });

    // Decompress the stored content
    res.json({ ...version, content: decompressContent(version.content) });
  } catch (error: any) {
    console.error('[Version Detail Error]', error.message);
    res.status(500).json({ message: 'Failed to fetch version' });
  }
});

// Restore article to a previous version
router.post('/:articleId/restore/:version', authenticate, authorize(['ADMIN']), async (req: any, res) => {
  try {
    const snapshot = await prisma.articleVersion.findFirst({
      where: {
        articleId: req.params.articleId,
        version: parseInt(req.params.version)
      }
    });
    if (!snapshot) return res.status(404).json({ message: 'Version not found' });

    // Get current article state to save as a new version before restoring
    const current = await prisma.article.findUnique({
      where: { id: req.params.articleId }
    });
    if (!current) return res.status(404).json({ message: 'Article not found' });

    const latestVersion = await prisma.articleVersion.findFirst({
      where: { articleId: req.params.articleId },
      orderBy: { version: 'desc' }
    });
    const nextVersion = (latestVersion?.version ?? 0) + 1;

    // Save current state as a version before restoring
    await prisma.articleVersion.create({
      data: {
        articleId: current.id,
        title: current.title,
        content: current.content,
        editedBy: req.user.id,
        version: nextVersion,
        changeNote: `Snapshot before restoring to v${req.params.version}`
      }
    });

    // Restore the article to the snapshot's content
    const restored = await prisma.article.update({
      where: { id: req.params.articleId },
      data: {
        title: snapshot.title,
        content: snapshot.content // keep compressed as-is
      }
    });

    res.json({ message: `Article restored to version ${req.params.version}`, article: restored });
  } catch (error: any) {
    console.error('[Version Restore Error]', error.message);
    res.status(500).json({ message: 'Failed to restore version' });
  }
});

export default router;
