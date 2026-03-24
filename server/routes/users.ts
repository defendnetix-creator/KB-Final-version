import express from 'express';
import prisma from '../config/db.ts';
import { authenticate, authorize, invalidateUserCache } from '../middleware/auth.ts';

const router = express.Router();

// Get all users for the organization (Admin only)
router.get('/', authenticate, authorize(['ADMIN']), async (req: any, res) => {
  try {
    const users = await prisma.user.findMany({
      where: {
        organizationId: req.user.orgId,
        isDeleted: false
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        status: true,
        createdAt: true,
        updatedAt: true
      },
      orderBy: { createdAt: 'asc' }
    });
    res.json(users);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Toggle role between USER and ADMIN
router.patch('/:id/role', authenticate, authorize(['ADMIN']), async (req: any, res) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (user.id === req.user.id) return res.status(400).json({ message: 'Cannot change your own role' });

    const newRole = user.role === 'ADMIN' ? 'USER' : 'ADMIN';
    const updated = await prisma.user.update({
      where: { id: req.params.id },
      data: { role: newRole },
      select: { id: true, role: true }
    });
    // Invalidate the auth cache so the new role takes effect on the next request.
    invalidateUserCache(req.params.id);
    res.json(updated);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Toggle status between ACTIVE and INACTIVE (suspend / activate)
router.patch('/:id/status', authenticate, authorize(['ADMIN']), async (req: any, res) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (user.id === req.user.id) return res.status(400).json({ message: 'Cannot suspend yourself' });

    const newStatus = user.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    const updated = await prisma.user.update({
      where: { id: req.params.id },
      data: { status: newStatus },
      select: { id: true, status: true }
    });
    // Invalidate the auth cache so suspension takes effect on the next API request.
    invalidateUserCache(req.params.id);
    res.json(updated);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Hard delete — permanently removes the user; their articles are reassigned to the requesting admin
router.delete('/:id', authenticate, authorize(['ADMIN']), async (req: any, res) => {
  try {
    if (req.params.id === req.user.id) {
      return res.status(400).json({ message: 'Cannot delete yourself' });
    }

    // Confirm both the target user and the requesting admin actually exist in the DB.
    const [userToDelete, requestingAdmin] = await Promise.all([
      prisma.user.findUnique({ where: { id: req.params.id } }),
      prisma.user.findUnique({ where: { id: req.user.id } }),
    ]);

    if (!userToDelete) {
      return res.status(404).json({ message: 'User not found' });
    }
    if (!requestingAdmin) {
      return res.status(401).json({ message: 'Session invalid — please log out and back in.' });
    }

    // Reassign the deleted user's articles to the requesting admin so content is preserved.
    await prisma.article.updateMany({
      where: { authorId: req.params.id },
      data: { authorId: requestingAdmin.id }
    });

    // Now safe to delete — no FK references remain.
    await prisma.user.delete({ where: { id: req.params.id } });
    invalidateUserCache(req.params.id);
    res.json({ message: 'User deleted successfully' });
  } catch (error: any) {
    console.error('[Delete User Error]', error.code, error.message);
    if (error.code === 'P2025') return res.status(404).json({ message: 'User not found' });
    if (error.code === 'P2003') return res.status(409).json({ message: 'Cannot delete — references still exist in the database.', detail: error.message });
    res.status(500).json({ message: 'Server error', detail: error.message });
  }
});

export default router;
