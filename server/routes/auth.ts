import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import prisma from '../config/db.ts';
import { authenticate } from '../middleware/auth.ts';

const router = express.Router();

// ── Login ────────────────────────────────────────────────────────────────────
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required.' });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
      include: { organization: true }
    });

    if (!user || user.isDeleted) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    if (user.status === 'INACTIVE') {
      return res.status(403).json({ code: 'SUSPENDED', message: 'Your account has been suspended by an administrator.' });
    }

    // Account was created via Supabase/Google — no local password set yet.
    if (user.password === 'supabase-auth') {
      return res.status(401).json({
        code: 'NEEDS_LOCAL_PASSWORD',
        message: 'This account was created via Google sign-in. Go to the Sign Up page and register with the same email to set a local password.'
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, orgId: user.organizationId },
      process.env.JWT_SECRET || 'secret',
      { expiresIn: '1d' }
    );

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        organization: user.organization
      }
    });
  } catch (error: any) {
    console.error('[Login Error]', error.message);
    res.status(500).json({ message: 'Server error during login.' });
  }
});

// ── Sign Up / Claim account ───────────────────────────────────────────────────
// If the account was created via Supabase (password = 'supabase-auth'), the user
// can claim it by signing up with the same email — we update their password.
router.post('/signup', async (req, res) => {
  const { email, password, firstName, lastName, role } = req.body;

  if (!email?.trim() || !password || !firstName?.trim() || !lastName?.trim()) {
    return res.status(400).json({ message: 'Email, password, first name, and last name are required.' });
  }
  if (password.length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters.' });
  }

  try {
    const existing = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
      include: { organization: true }
    });

    // Allow Supabase-created users to set a local password (claim their account).
    if (existing && existing.password === 'supabase-auth') {
      const hashedPassword = await bcrypt.hash(password, 10);
      const updated = await prisma.user.update({
        where: { id: existing.id },
        data: {
          password: hashedPassword,
          firstName: firstName.trim(),
          lastName: lastName.trim(),
        },
        include: { organization: true }
      });
      const token = jwt.sign(
        { id: updated.id, email: updated.email, role: updated.role, orgId: updated.organizationId },
        process.env.JWT_SECRET || 'secret',
        { expiresIn: '1d' }
      );
      return res.status(200).json({
        token,
        user: {
          id: updated.id,
          email: updated.email,
          firstName: updated.firstName,
          lastName: updated.lastName,
          role: updated.role,
          organization: updated.organization
        }
      });
    }

    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists. Try signing in instead.' });
    }

    let org = await prisma.organization.findFirst({ where: { isDeleted: false } });
    if (!org) {
      org = await prisma.organization.create({
        data: { name: 'Enterprise Corp', slug: 'enterprise-corp' }
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = await prisma.user.create({
      data: {
        email: email.toLowerCase().trim(),
        password: hashedPassword,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        role: role === 'ADMIN' ? 'ADMIN' : 'USER',
        organizationId: org.id
      },
      include: { organization: true }
    });

    const token = jwt.sign(
      { id: newUser.id, email: newUser.email, role: newUser.role, orgId: newUser.organizationId },
      process.env.JWT_SECRET || 'secret',
      { expiresIn: '1d' }
    );

    res.status(201).json({
      token,
      user: {
        id: newUser.id,
        email: newUser.email,
        firstName: newUser.firstName,
        lastName: newUser.lastName,
        role: newUser.role,
        organization: newUser.organization
      }
    });
  } catch (error: any) {
    console.error('[Signup Error]', error.message);
    res.status(500).json({ message: 'Server error during signup.' });
  }
});

// ── Seed (run once to create default users) ──────────────────────────────────
router.post('/seed', async (req, res) => {
  try {
    const org = await prisma.organization.create({
      data: { name: 'KB Enterprise', slug: 'kb-enterprise' }
    });

    const hashedPassword = await bcrypt.hash('password123', 10);

    const admin = await prisma.user.create({
      data: {
        email: 'admin@kb.com',
        password: hashedPassword,
        firstName: 'Admin',
        lastName: 'User',
        role: 'ADMIN',
        organizationId: org.id
      }
    });

    const user = await prisma.user.create({
      data: {
        email: 'user@kb.com',
        password: hashedPassword,
        firstName: 'Normal',
        lastName: 'User',
        role: 'USER',
        organizationId: org.id
      }
    });

    console.log('[Seed] admin@kb.com and user@kb.com ready.');
    res.json({ message: 'Seed successful', adminEmail: admin.email, userEmail: user.email });
  } catch (error: any) {
    console.error('[Seed Error]', error.message);
    res.status(500).json({ message: 'Seed failed', error: error.message });
  }
});

// ── Update current user profile ───────────────────────────────────────────────
router.patch('/profile', authenticate, async (req: any, res) => {
  const { firstName, lastName } = req.body;
  if (!firstName?.trim() || !lastName?.trim()) {
    return res.status(400).json({ message: 'First name and last name are required' });
  }
  try {
    const updated = await prisma.user.update({
      where: { id: req.user.id },
      data: { firstName: firstName.trim(), lastName: lastName.trim() },
      include: { organization: true }
    });
    res.json({
      id: updated.id,
      firstName: updated.firstName,
      lastName: updated.lastName,
      email: updated.email,
      role: updated.role,
      status: updated.status,
      organization: updated.organization
    });
  } catch (error: any) {
    console.error('[Profile Update Error]', error.message);
    res.status(500).json({ message: 'Server error' });
  }
});

// ── Get current user profile ──────────────────────────────────────────────────
router.get('/me', authenticate, async (req: any, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: { organization: true }
    });

    if (!user || user.isDeleted) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (user.status === 'INACTIVE') {
      return res.status(403).json({ code: 'SUSPENDED', message: 'Your account has been suspended by an administrator.' });
    }

    res.json({
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      status: user.status,
      organization: user.organization
    });
  } catch (error: any) {
    console.error('[Me Error]', error.message);
    res.status(500).json({ message: 'Server error' });
  }
});

export default router;
