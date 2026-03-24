import { Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import prisma from '../config/db.ts';

// Cache resolved user records so we don't hit the DB on every API request.
// Key = Supabase user UUID (sub claim). TTL = 5 minutes.
const userCache = new Map<string, { user: any; ts: number }>();
const USER_CACHE_TTL = 5 * 60 * 1000;

const getCachedUser = (sub: string) => {
  const entry = userCache.get(sub);
  return entry && Date.now() - entry.ts < USER_CACHE_TTL ? entry.user : null;
};
const setCachedUser = (sub: string, user: any) =>
  userCache.set(sub, { user, ts: Date.now() });

// Called by the users route after role / status changes so stale data isn't served.
export const invalidateUserCache = (userId: string) => {
  userCache.delete(userId);
};

export const authenticate = async (req: any, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Unauthorized' });
  }

  const token = authHeader.split(' ')[1];
  try {
    // 1. Try local JWT_SECRET first (tokens from /api/auth/login).
    //    These already embed id/email/role/orgId — no DB lookup needed.
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret') as any;
      // Local tokens don't carry status — check DB only if suspended flag could have changed.
      req.user = decoded;
      return next();
    } catch {
      // Not a local token — fall through to Supabase path.
    }

    // 2. Verify as a Supabase token.
    let decoded: any;
    if (process.env.SUPABASE_JWT_SECRET) {
      const secretBuffer = Buffer.from(process.env.SUPABASE_JWT_SECRET, 'base64');
      try {
        decoded = jwt.verify(token, secretBuffer, { algorithms: ['HS256'] });
      } catch (verifyErr: any) {
        console.warn('Supabase token verification failed, falling back to decode:', verifyErr.message);
        decoded = jwt.decode(token);
        if (!decoded) return res.status(401).json({ message: 'Invalid token format' });
      }
    } else {
      decoded = jwt.decode(token);
    }

    if (!decoded || !decoded.sub) {
      return res.status(401).json({ message: 'Invalid token' });
    }

    // 3. Check in-memory cache before hitting DB.
    const cached = getCachedUser(decoded.sub);
    if (cached) {
      if (cached.status === 'INACTIVE') {
        return res.status(403).json({ code: 'SUSPENDED', message: 'Your account has been suspended by an administrator.' });
      }
      req.user = cached;
      return next();
    }

    const email = decoded.email || decoded.user_metadata?.email;
    if (!email) {
      return res.status(401).json({ message: 'Token missing email claim' });
    }

    // 4. First-time lookup — resolve, status-check, and cache the user record.
    try {
      let localUser = await prisma.user.findUnique({
        where: { email },
        include: { organization: true }
      });

      if (!localUser) {
        let org = await prisma.organization.findFirst();
        if (!org) {
          org = await prisma.organization.create({
            data: { name: 'Default Organization', slug: 'default' }
          });
        }
        localUser = await prisma.user.create({
          data: {
            id: decoded.sub,
            email,
            password: 'supabase-auth',
            firstName: decoded.user_metadata?.firstName || 'User',
            lastName: decoded.user_metadata?.lastName || '',
            role: decoded.user_metadata?.role || 'USER',
            organizationId: org.id
          },
          include: { organization: true }
        });
      } else {
        const supabaseRole = decoded.user_metadata?.role;
        if (supabaseRole && supabaseRole !== localUser.role && !(localUser.role === 'ADMIN' && supabaseRole === 'USER')) {
          localUser = await prisma.user.update({
            where: { id: localUser.id },
            data: { role: supabaseRole },
            include: { organization: true }
          });
        }
      }

      // Reject suspended users immediately — before caching.
      if (localUser.status === 'INACTIVE') {
        return res.status(403).json({ code: 'SUSPENDED', message: 'Your account has been suspended by an administrator.' });
      }

      const mappedUser = {
        id: localUser.id,
        email: localUser.email,
        role: localUser.role,
        status: localUser.status,
        orgId: localUser.organizationId
      };

      setCachedUser(decoded.sub, mappedUser);
      req.user = mappedUser;
      next();
    } catch (dbError: any) {
      console.error('Database error during auth:', dbError.message);
      let message = 'Internal server error during authentication';
      if (dbError.message.includes("Can't reach database server")) message = 'Database connection failed. Please check your DATABASE_URL.';
      else if (dbError.message.includes('DATABASE_URL')) message = 'DATABASE_URL is missing or invalid.';
      else if (dbError.message.includes('does not exist')) message = 'Database tables are missing. Please run migrations.';
      return res.status(500).json({ message, error: dbError.message });
    }
  } catch (error) {
    console.error('Auth error:', error);
    return res.status(401).json({ message: 'Invalid token' });
  }
};

export const authorize = (roles: string[]) => {
  return (req: any, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    next();
  };
};
