import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { Router } from 'express';
import { requireSessionUser } from './auth';
import { prisma } from './prisma';

export const workspaceRouter = Router();
workspaceRouter.use(requireSessionUser);

function hashToken(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

export async function recordWorkspaceActivity(input: {
  userId: string;
  workspaceId: string;
  projectId?: string | null;
  description: string;
}) {
  await prisma.activityLog.create({
    data: {
      userId: input.userId,
      workspaceId: input.workspaceId,
      projectId: input.projectId ?? null,
      description: input.description,
    },
  });
}

workspaceRouter.get('/workspaces', async (req, res) => {
  try {
    const userId = req.session.userId!;
    const workspaces = await prisma.workspace.findMany({
      where: { members: { some: { userId } } },
      include: {
        members: { select: { userId: true, role: true } },
        _count: { select: { projects: true } },
      },
      orderBy: { createdAt: 'asc' },
    });

    res.json({
      success: true,
      data: workspaces.map((ws) => {
        const me = ws.members.find((m) => m.userId === userId);
        return {
          id: ws.id,
          name: ws.name,
          description: ws.description,
          ownerId: ws.ownerId,
          slug: ws.slug,
          tier: ws.tier,
          memberCount: ws.members.length,
          projectCount: ws._count.projects,
          currentUserRole: me?.role ?? 'Member',
        };
      }),
      message: 'Workspaces retrieved',
    });
  } catch (error) {
    console.error('List workspaces error:', error);
    res.status(500).json({ success: false, message: 'Failed to load workspaces.' });
  }
});

workspaceRouter.post('/workspaces', async (req, res) => {
  try {
    const userId = req.session.userId!;
    const { name, description = '', tier = 'Team Workspace' } = req.body as {
      name?: string;
      description?: string;
      tier?: string;
    };

    const cleanName = (name ?? '').trim();
    if (cleanName.length < 2) {
      res.status(400).json({ success: false, message: 'Workspace name must be at least 2 characters.' });
      return;
    }

    const id = `ws-${randomUUID().slice(0, 8)}`;
    const slug = `${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24)}-${randomUUID().slice(0, 4)}`;

    const created = await prisma.workspace.create({
      data: {
        id,
        name: cleanName,
        description: description.trim(),
        ownerId: userId,
        slug,
        tier: tier === 'Personal' ? 'Personal' : 'Team Workspace',
        members: { create: { userId, role: 'Owner' } },
      },
      include: { members: true, _count: { select: { projects: true } } },
    });

    await recordWorkspaceActivity({
      userId,
      workspaceId: created.id,
      description: `Created workspace "${created.name}"`,
    });

    res.status(201).json({
      success: true,
      data: {
        id: created.id,
        name: created.name,
        description: created.description,
        ownerId: created.ownerId,
        slug: created.slug,
        tier: created.tier,
        memberCount: created.members.length,
        projectCount: created._count.projects,
        currentUserRole: 'Owner',
      },
      message: 'Workspace created successfully',
    });
  } catch (error) {
    console.error('Create workspace error:', error);
    res.status(500).json({ success: false, message: 'Failed to create workspace.' });
  }
});

workspaceRouter.patch('/workspaces/:id', async (req, res) => {
  try {
    const userId = req.session.userId!;
    const workspaceId = req.params.id;
    const membership = await prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId } },
    });
    if (!membership) {
      res.status(403).json({ success: false, message: 'Access denied to workspace.' });
      return;
    }
    if (membership.role !== 'Owner' && membership.role !== 'Admin') {
      res.status(403).json({ success: false, message: 'Only Owners or Admins can edit workspace settings.' });
      return;
    }

    const { name, description, tier } = req.body as {
      name?: string;
      description?: string;
      tier?: string;
    };
    const data: Record<string, unknown> = {};
    if (name !== undefined) data.name = name.trim();
    if (description !== undefined) data.description = description.trim();
    if (tier !== undefined) data.tier = tier;

    const updated = await prisma.workspace.update({
      where: { id: workspaceId },
      data,
      include: { members: true, _count: { select: { projects: true } } },
    });

    res.json({
      success: true,
      data: {
        id: updated.id,
        name: updated.name,
        description: updated.description,
        ownerId: updated.ownerId,
        slug: updated.slug,
        tier: updated.tier,
        memberCount: updated.members.length,
        projectCount: updated._count.projects,
        currentUserRole: membership.role,
      },
      message: 'Workspace updated successfully',
    });
  } catch (error) {
    console.error('Update workspace error:', error);
    res.status(500).json({ success: false, message: 'Failed to update workspace.' });
  }
});

workspaceRouter.delete('/workspaces/:id', async (req, res) => {
  try {
    const userId = req.session.userId!;
    const workspaceId = req.params.id;
    const ws = await prisma.workspace.findUnique({ where: { id: workspaceId } });
    if (!ws) {
      res.status(404).json({ success: false, message: 'Workspace not found.' });
      return;
    }
    if (ws.ownerId !== userId) {
      res.status(403).json({ success: false, message: 'Only the workspace owner can delete it.' });
      return;
    }
    const count = await prisma.workspaceMember.count({ where: { userId } });
    if (count <= 1) {
      res.status(400).json({ success: false, message: 'You must retain at least one workspace.' });
      return;
    }

    await prisma.workspace.delete({ where: { id: workspaceId } });
    res.json({ success: true, data: { deletedId: workspaceId }, message: 'Workspace deleted' });
  } catch (error) {
    console.error('Delete workspace error:', error);
    res.status(500).json({ success: false, message: 'Failed to delete workspace.' });
  }
});

workspaceRouter.get('/workspaces/:id/members', async (req, res) => {
  try {
    const userId = req.session.userId!;
    const workspaceId = req.params.id;
    const me = await prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId } },
    });
    if (!me) {
      res.status(403).json({ success: false, message: 'Access denied.' });
      return;
    }

    const members = await prisma.workspaceMember.findMany({
      where: { workspaceId },
      include: { user: true },
      orderBy: { joinedAt: 'asc' },
    });

    res.json({
      success: true,
      data: members.map((m) => ({
        id: m.id,
        workspaceId: m.workspaceId,
        userId: m.user.id,
        fullName: m.user.name,
        email: m.user.email,
        title: m.user.title,
        profilePicture: m.user.avatarUrl,
        avatarColor: m.user.avatarColor,
        role: m.role,
        isOnline: m.user.id === userId,
        joinedAt: m.joinedAt.toISOString(),
      })),
      message: 'Workspace members retrieved',
    });
  } catch (error) {
    console.error('List members error:', error);
    res.status(500).json({ success: false, message: 'Failed to load members.' });
  }
});

workspaceRouter.patch('/workspaces/:id/members/:memberId', async (req, res) => {
  try {
    const userId = req.session.userId!;
    const { id: workspaceId, memberId } = req.params;
    const me = await prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId } },
    });
    if (!me || (me.role !== 'Owner' && me.role !== 'Admin')) {
      res.status(403).json({ success: false, message: 'Only Owners and Admins can update roles.' });
      return;
    }

    const { role } = req.body as { role?: 'Admin' | 'Member' };
    if (role !== 'Admin' && role !== 'Member') {
      res.status(400).json({ success: false, message: 'Role must be Admin or Member.' });
      return;
    }

    const updated = await prisma.workspaceMember.update({
      where: { id: memberId },
      data: { role },
      include: { user: true },
    });

    res.json({
      success: true,
      data: {
        id: updated.id,
        workspaceId: updated.workspaceId,
        userId: updated.user.id,
        fullName: updated.user.name,
        email: updated.user.email,
        title: updated.user.title,
        profilePicture: updated.user.avatarUrl,
        avatarColor: updated.user.avatarColor,
        role: updated.role,
        isOnline: updated.user.id === userId,
        joinedAt: updated.joinedAt.toISOString(),
      },
      message: 'Role updated',
    });
  } catch (error) {
    console.error('Update member role error:', error);
    res.status(500).json({ success: false, message: 'Failed to update role.' });
  }
});

workspaceRouter.delete('/workspaces/:id/members/:memberId', async (req, res) => {
  try {
    const userId = req.session.userId!;
    const { id: workspaceId, memberId } = req.params;
    const me = await prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId } },
    });
    if (!me || (me.role !== 'Owner' && me.role !== 'Admin')) {
      res.status(403).json({ success: false, message: 'Only Owners and Admins can remove members.' });
      return;
    }

    await prisma.workspaceMember.delete({ where: { id: memberId } });
    res.json({ success: true, data: { removedId: memberId }, message: 'Member removed' });
  } catch (error) {
    console.error('Remove member error:', error);
    res.status(500).json({ success: false, message: 'Failed to remove member.' });
  }
});

workspaceRouter.get('/workspaces/:id/invitations', async (req, res) => {
  try {
    const userId = req.session.userId!;
    const workspaceId = req.params.id;
    const me = await prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId } },
    });
    if (!me) {
      res.status(403).json({ success: false, message: 'Access denied.' });
      return;
    }

    const list = await prisma.invitation.findMany({
      where: { workspaceId },
      include: { sender: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 25,
    });

    res.json({
      success: true,
      data: list.map((inv) => ({
        id: inv.id,
        workspaceId: inv.workspaceId,
        email: inv.email,
        role: inv.role,
        status: inv.status,
        invitedByName: inv.sender.name,
        expiresAt: inv.expiresAt.toISOString(),
        createdAt: inv.createdAt.toISOString(),
      })),
      message: 'Invitations retrieved',
    });
  } catch (error) {
    console.error('List workspace invitations error:', error);
    res.status(500).json({ success: false, message: 'Failed to load invitations.' });
  }
});

workspaceRouter.post('/workspaces/:id/invitations', async (req, res) => {
  try {
    const userId = req.session.userId!;
    const workspaceId = req.params.id;
    const me = await prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId } },
    });
    if (!me || (me.role !== 'Owner' && me.role !== 'Admin')) {
      res.status(403).json({ success: false, message: 'Only Owners and Admins can invite members.' });
      return;
    }

    const { email, role = 'Member' } = req.body as { email?: string; role?: string };
    const cleanEmail = (email ?? '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      res.status(400).json({ success: false, message: 'Valid email is required.' });
      return;
    }

    const rawToken = `ds_inv_${randomBytes(24).toString('base64url')}`;
    const inv = await prisma.invitation.create({
      data: {
        workspaceId,
        email: cleanEmail,
        role: role === 'Admin' ? 'Admin' : 'Member',
        status: 'Pending',
        tokenHash: hashToken(rawToken),
        invitedBy: userId,
        expiresAt: new Date(Date.now() + 7 * 24 * 3600 * 1000),
      },
    });

    const appUrl = (process.env.APP_URL ?? 'http://localhost:5173').replace(/\/+$/, '');
    res.status(201).json({
      success: true,
      data: {
        id: inv.id,
        token: rawToken,
        inviteUrl: `${appUrl}/?invite=${encodeURIComponent(rawToken)}`,
        email: inv.email,
        role: inv.role,
      },
      message: 'Invitation sent successfully',
    });
  } catch (error) {
    console.error('Create workspace invitation error:', error);
    res.status(500).json({ success: false, message: 'Failed to create invitation.' });
  }
});

workspaceRouter.get('/invitations/me', async (req, res) => {
  try {
    const userId = req.session.userId!;
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      res.json({ success: true, data: [], message: 'No invitations' });
      return;
    }

    const list = await prisma.invitation.findMany({
      where: {
        email: user.email.toLowerCase(),
        status: 'Pending',
        expiresAt: { gt: new Date() },
      },
      include: {
        workspace: { select: { name: true } },
        sender: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      success: true,
      data: list.map((inv) => ({
        id: inv.id,
        workspaceId: inv.workspaceId,
        workspaceName: inv.workspace.name,
        email: inv.email,
        role: inv.role,
        status: inv.status,
        invitedByName: inv.sender.name,
        expiresAt: inv.expiresAt.toISOString(),
        createdAt: inv.createdAt.toISOString(),
      })),
      message: 'Pending invitations retrieved',
    });
  } catch (error) {
    console.error('My invitations error:', error);
    res.status(500).json({ success: false, message: 'Failed to load invitations.' });
  }
});

workspaceRouter.post('/invitations/accept', async (req, res) => {
  try {
    const userId = req.session.userId!;
    const user = await prisma.user.findUnique({ where: { id: userId } });
    const { token, invitationId } = req.body as { token?: string; invitationId?: string };

    const inv = token
      ? await prisma.invitation.findUnique({
          where: { tokenHash: hashToken(token.trim()) },
          include: { workspace: true },
        })
      : invitationId
        ? await prisma.invitation.findUnique({
            where: { id: invitationId },
            include: { workspace: true },
          })
        : null;

    if (!inv || inv.expiresAt <= new Date()) {
      res.status(404).json({ success: false, message: 'Invalid or expired invitation.' });
      return;
    }
    if (invitationId && user && inv.email.toLowerCase() !== user.email.toLowerCase()) {
      res.status(403).json({ success: false, message: 'Invitation belongs to another email.' });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.workspaceMember.upsert({
        where: { workspaceId_userId: { workspaceId: inv.workspaceId, userId } },
        create: {
          workspaceId: inv.workspaceId,
          userId,
          role: inv.role === 'Admin' ? 'Admin' : 'Member',
        },
        update: {},
      });
      if (inv.projectId) {
        await tx.projectMember.upsert({
          where: { projectId_userId: { projectId: inv.projectId, userId } },
          create: {
            projectId: inv.projectId,
            userId,
            role: inv.role === 'Viewer' ? 'Viewer' : 'Editor',
          },
          update: {},
        });
      }
      await tx.invitation.update({ where: { id: inv.id }, data: { status: 'Accepted' } });
    });

    res.json({
      success: true,
      data: {
        joined: true,
        workspaceId: inv.workspaceId,
        workspaceName: inv.workspace.name,
      },
      message: `Joined "${inv.workspace.name}"`,
    });
  } catch (error) {
    console.error('Accept invitation error:', error);
    res.status(500).json({ success: false, message: 'Failed to accept invitation.' });
  }
});

workspaceRouter.post('/invitations/:id/decline', async (req, res) => {
  try {
    await prisma.invitation.update({
      where: { id: req.params.id },
      data: { status: 'Declined' },
    });
    res.json({ success: true, data: { declined: true }, message: 'Invitation declined' });
  } catch (error) {
    console.error('Decline invitation error:', error);
    res.status(500).json({ success: false, message: 'Failed to decline invitation.' });
  }
});

workspaceRouter.get('/workspaces/:id/activities', async (req, res) => {
  try {
    const userId = req.session.userId!;
    const workspaceId = req.params.id;
    const me = await prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId } },
    });
    if (!me) {
      res.status(403).json({ success: false, message: 'Access denied.' });
      return;
    }

    const rows = await prisma.activityLog.findMany({
      where: { workspaceId },
      include: {
        user: { select: { id: true, name: true, avatarColor: true, avatarUrl: true } },
        project: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });

    res.json({
      success: true,
      data: rows.map((r) => ({
        id: r.id,
        userId: r.userId,
        userName: r.user.name,
        userAvatarColor: r.user.avatarColor,
        userProfilePicture: r.user.avatarUrl,
        workspaceId: r.workspaceId,
        projectId: r.projectId,
        projectName: r.project?.name ?? null,
        description: r.description,
        createdAt: r.createdAt.toISOString(),
      })),
      message: 'Activities retrieved',
    });
  } catch (error) {
    console.error('List activities error:', error);
    res.status(500).json({ success: false, message: 'Failed to load activities.' });
  }
});

workspaceRouter.get('/dashboard/summary', async (req, res) => {
  try {
    const userId = req.session.userId!;
    const workspaceId = req.query.workspaceId?.toString();

    const wsRows = await prisma.workspace.findMany({
      where: {
        ...(workspaceId && workspaceId !== 'all' ? { id: workspaceId } : {}),
        members: { some: { userId } },
      },
      select: { id: true },
    });
    const wsIds = wsRows.map((w) => w.id);

    const [projects, tasks, activities, members] = await Promise.all([
      prisma.project.findMany({
        where: {
          OR: [{ workspaceId: { in: wsIds } }, { members: { some: { userId } } }],
        },
        select: { id: true, status: true },
      }),
      prisma.task.findMany({
        where: {
          project: {
            OR: [{ workspaceId: { in: wsIds } }, { members: { some: { userId } } }],
          },
        },
        select: { id: true, status: true },
      }),
      prisma.activityLog.findMany({
        where: { workspaceId: { in: wsIds } },
        include: {
          user: { select: { id: true, name: true, avatarColor: true, avatarUrl: true } },
          project: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 15,
      }),
      prisma.workspaceMember.findMany({
        where: { workspaceId: { in: wsIds } },
        include: { user: true },
        orderBy: { joinedAt: 'asc' },
      }),
    ]);

    const deduped = new Map<string, unknown>();
    for (const m of members) {
      if (!deduped.has(m.user.id)) {
        deduped.set(m.user.id, {
          id: m.id,
          workspaceId: m.workspaceId,
          userId: m.user.id,
          fullName: m.user.name,
          email: m.user.email,
          title: m.user.title,
          profilePicture: m.user.avatarUrl,
          avatarColor: m.user.avatarColor,
          role: m.role,
          isOnline: m.user.id === userId,
          joinedAt: m.joinedAt.toISOString(),
        });
      }
    }

    const completedTasks = tasks.filter((t) => t.status === 'Completed').length;

    res.json({
      success: true,
      data: {
        stats: {
          totalProjects: projects.length,
          activeProjects: projects.filter((p) => p.status === 'Active').length,
          pendingTasks: tasks.length - completedTasks,
          completedTasks,
        },
        recentActivities: activities.map((r) => ({
          id: r.id,
          userId: r.userId,
          userName: r.user.name,
          userAvatarColor: r.user.avatarColor,
          userProfilePicture: r.user.avatarUrl,
          workspaceId: r.workspaceId,
          projectId: r.projectId,
          projectName: r.project?.name ?? null,
          description: r.description,
          createdAt: r.createdAt.toISOString(),
        })),
        teamMembers: Array.from(deduped.values()),
      },
      message: 'Dashboard summary retrieved',
    });
  } catch (error) {
    console.error('Dashboard summary error:', error);
    res.status(500).json({ success: false, message: 'Failed to load summary.' });
  }
});
