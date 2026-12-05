import { createHash, randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router, type NextFunction, type Request, type Response } from 'express';
import { prisma } from './prisma';

declare module 'express-session' {
  interface SessionData {
    githubOAuthState?: string;
    userId?: string;
  }
}

export function formatAuthUser(user: {
  id: string;
  name: string;
  email: string;
  guestId: string | null;
  title: string;
  avatarUrl: string | null;
  avatarColor: string;
  createdAt: Date;
}) {
  return {
    id: user.id,
    username: user.email.split('@')[0],
    fullName: user.name,
    email: user.email,
    guestId: user.guestId,
    isGuest: Boolean(user.guestId),
    profilePicture: user.avatarUrl ?? null,
    title: user.title || 'Software Engineer',
    avatarColor: user.avatarColor || '#6366F1',
    createdAt: user.createdAt.toISOString(),
  };
}

export function requireSessionUser(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!req.session.userId) {
    res.status(401).json({
      success: false,
      message: 'Authentication required. Please sign in.',
    });
    return;
  }
  next();
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export const authRouter = Router();

authRouter.post('/register', async (req, res) => {
  try {
    const body = req.body as {
      fullName?: string;
      name?: string;
      email?: string;
      password?: string;
      title?: string;
    };

    const name = (body.fullName ?? body.name ?? '').trim();
    const email = (body.email ?? '').trim().toLowerCase();
    const password = body.password ?? '';
    const title = (body.title ?? '').trim() || 'Software Engineer';

    if (name.length < 2) {
      res.status(400).json({ success: false, message: 'Full name must be at least 2 characters.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ success: false, message: 'Password must be at least 8 characters.' });
      return;
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      res.status(409).json({ success: false, message: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { name, email, title, passwordHash },
      });

      const wsId = `ws-${randomUUID().slice(0, 8)}`;
      await tx.workspace.create({
        data: {
          id: wsId,
          name: `${name.split(' ')[0]}'s Workspace`,
          description: 'Personal DevStudio collaborative workspace.',
          ownerId: user.id,
          slug: `personal-${randomUUID().slice(0, 6)}`,
          tier: 'Personal',
          members: {
            create: { userId: user.id, role: 'Owner' },
          },
        },
      });

      return user;
    });

    req.session.userId = created.id;
    req.session.save((err) => {
      if (err) {
        res.status(500).json({ success: false, message: 'Unable to persist session.' });
        return;
      }
      res.status(201).json({
        success: true,
        data: { user: formatAuthUser(created) },
        message: 'Account created successfully',
      });
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ success: false, message: 'Failed to create account.' });
  }
});

authRouter.post('/login', async (req, res) => {
  try {
    const body = req.body as { email?: string; password?: string };
    const email = (body.email ?? '').trim().toLowerCase();
    const password = body.password ?? '';

    if (!email || !password) {
      res.status(400).json({ success: false, message: 'Email and password are required.' });
      return;
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      res.status(401).json({ success: false, message: 'Invalid email or password.' });
      return;
    }

    req.session.userId = user.id;
    req.session.save((err) => {
      if (err) {
        res.status(500).json({ success: false, message: 'Unable to persist session.' });
        return;
      }
      res.json({
        success: true,
        data: { user: formatAuthUser(user) },
        message: 'Signed in successfully',
      });
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ success: false, message: 'Failed to sign in.' });
  }
});

authRouter.post('/guest', async (req, res) => {
  try {
    const requestedGuestId =
      (req.body as { guestId?: string } | undefined)?.guestId?.trim() ||
      `guest-${randomUUID().slice(0, 10)}`;
    const existing = await prisma.user.findUnique({
      where: { guestId: requestedGuestId },
    });

    let guestUser = existing;
    if (!guestUser) {
      const passwordHash = await bcrypt.hash(randomBytes(16).toString('hex'), 10);
      guestUser = await prisma.$transaction(async (tx) => {
        const created = await tx.user.create({
          data: {
            name: `Guest (${requestedGuestId.slice(0, 8)})`,
            email: `${requestedGuestId}@guest.devstudio.local`,
            guestId: requestedGuestId,
            title: 'Guest Collaborator',
            passwordHash,
            avatarColor: '#0EA5E9',
          },
        });
        await tx.workspace.create({
          data: {
            id: `ws-${randomUUID().slice(0, 8)}`,
            name: 'Guest Workspace',
            description: 'Guest collaborative workspace.',
            ownerId: created.id,
            slug: `guest-${randomUUID().slice(0, 6)}`,
            tier: 'Personal',
            members: { create: { userId: created.id, role: 'Owner' } },
          },
        });
        return created;
      });
    }

    req.session.userId = guestUser.id;
    req.session.save((err) => {
      if (err) {
        res.status(500).json({ success: false, message: 'Unable to start guest session.' });
        return;
      }
      res.json({
        success: true,
        data: { user: formatAuthUser(guestUser) },
        message: 'Guest session started',
      });
    });
  } catch (error) {
    console.error('Guest session error:', error);
    res.status(500).json({ success: false, message: 'Failed to start guest session.' });
  }
});

authRouter.get('/me', async (req, res) => {
  try {
    const userId = req.session.userId;
    if (!userId) {
      res.status(401).json({ success: false, message: 'Authentication required. Please sign in.' });
      return;
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      res.status(401).json({ success: false, message: 'Session is no longer valid.' });
      return;
    }

    res.json({
      success: true,
      data: formatAuthUser(user),
      message: 'Authenticated user retrieved',
    });
  } catch (error) {
    console.error('Get me error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch current user.' });
  }
});

authRouter.patch('/profile', requireSessionUser, async (req, res) => {
  try {
    const userId = req.session.userId!;
    const body = req.body as {
      fullName?: string;
      name?: string;
      title?: string;
      profilePicture?: string | null;
      avatarColor?: string;
    };

    const data: Record<string, unknown> = {};
    const nextName = (body.fullName ?? body.name)?.trim();
    if (nextName !== undefined) {
      if (nextName.length < 2) {
        res.status(400).json({ success: false, message: 'Full name must be at least 2 characters.' });
        return;
      }
      data.name = nextName;
    }
    if (body.title !== undefined) data.title = body.title.trim() || 'Software Engineer';
    if (body.profilePicture !== undefined) data.avatarUrl = body.profilePicture;
    if (body.avatarColor !== undefined) data.avatarColor = body.avatarColor;

    const updated = await prisma.user.update({
      where: { id: userId },
      data,
    });

    res.json({
      success: true,
      data: formatAuthUser(updated),
      message: 'Profile updated successfully',
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ success: false, message: 'Failed to update profile.' });
  }
});

authRouter.post('/forgot-password', async (req, res) => {
  try {
    const email = ((req.body as { email?: string }).email ?? '').trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      res.json({
        success: true,
        data: { requested: true },
        message: 'If an account exists, password reset instructions have been prepared.',
      });
      return;
    }

    const rawToken = `rst_${randomBytes(20).toString('base64url')}`;
    const tokenHash = createHash('sha256').update(rawToken).digest('hex');
    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      },
    });

    res.json({
      success: true,
      data: {
        requested: true,
        ...(process.env.NODE_ENV !== 'production' ? { devResetToken: rawToken } : {}),
      },
      message: 'Password reset token generated.',
    });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ success: false, message: 'Failed to process password reset.' });
  }
});

authRouter.post('/reset-password', async (req, res) => {
  try {
    const { token, newPassword } = req.body as { token?: string; newPassword?: string };
    if (!token || !newPassword || newPassword.length < 8) {
      res.status(400).json({ success: false, message: 'Valid token and password (min 8 chars) are required.' });
      return;
    }

    const tokenHash = createHash('sha256').update(token.trim()).digest('hex');
    const record = await prisma.passwordResetToken.findUnique({ where: { tokenHash } });
    if (!record || record.usedAt || record.expiresAt <= new Date()) {
      res.status(400).json({ success: false, message: 'Invalid or expired reset token.' });
      return;
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await prisma.$transaction([
      prisma.user.update({ where: { id: record.userId }, data: { passwordHash } }),
      prisma.passwordResetToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
    ]);

    res.json({ success: true, data: { reset: true }, message: 'Password reset successfully.' });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ success: false, message: 'Failed to reset password.' });
  }
});

authRouter.post('/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      res.status(500).json({ success: false, message: 'Failed to sign out.' });
      return;
    }
    res.clearCookie('devstudio.sid', { path: '/' });
    res.json({
      success: true,
      data: { loggedOut: true },
      message: 'Signed out successfully',
    });
  });
});
