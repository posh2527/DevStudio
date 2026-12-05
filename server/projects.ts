import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { Router } from 'express';
import * as Y from 'yjs';
import { requireSessionUser } from './auth';
import { prisma } from './prisma';
import { buildStarterBoardConfiguration } from './templates';
import { recordWorkspaceActivity } from './workspaces';

export const projectRouter = Router();
projectRouter.use(requireSessionUser);

function hashToken(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

function extractToken(input: string): string {
  const trimmed = input.trim();
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    try {
      const u = new URL(trimmed);
      return (u.searchParams.get('invite') ?? u.searchParams.get('token') ?? u.pathname.split('/').pop() ?? '').trim();
    } catch {
      return '';
    }
  }
  return trimmed;
}

const projectInclude = {
  workspace: {
    select: {
      id: true,
      name: true,
      members: { include: { user: true } },
    },
  },
  members: { include: { user: true }, orderBy: { joinedAt: 'asc' as const } },
  favourites: { select: { userId: true } },
  _count: { select: { boards: true, tasks: true } },
  tasks: { where: { status: 'Completed' }, select: { id: true } },
} as const;

type LoadedProject = NonNullable<
  Awaited<ReturnType<typeof prisma.project.findUnique<{ where: { id: string }; include: typeof projectInclude }>>>
>;

function mapProjectDTO(p: LoadedProject, currentUserId: string) {
  const memberMap = new Map<string, {
    id: string;
    userId: string;
    username: string;
    name: string;
    email: string;
    role: string;
    avatar: string | null;
    avatarColor: string;
    joinedAt: string;
  }>();

  for (const m of p.members) {
    memberMap.set(m.user.id, {
      id: m.id,
      userId: m.user.id,
      username: m.user.email.split('@')[0],
      name: m.user.name,
      email: m.user.email,
      role: m.role,
      avatar: m.user.avatarUrl,
      avatarColor: m.user.avatarColor,
      joinedAt: m.joinedAt.toISOString(),
    });
  }

  for (const wm of p.workspace.members) {
    if (!memberMap.has(wm.user.id)) {
      memberMap.set(wm.user.id, {
        id: wm.id,
        userId: wm.user.id,
        username: wm.user.email.split('@')[0],
        name: wm.user.name,
        email: wm.user.email,
        role: wm.role === 'Owner' ? 'Owner' : 'Editor',
        avatar: wm.user.avatarUrl,
        avatarColor: wm.user.avatarColor,
        joinedAt: wm.joinedAt.toISOString(),
      });
    }
  }

  const members = Array.from(memberMap.values());
  const me = members.find((m) => m.userId === currentUserId);
  const ownership = members.length > 1 || p.ownerId !== currentUserId ? 'shared' : 'personal';

  return {
    id: p.id,
    name: p.name,
    description: p.description,
    templateType: p.templateType,
    status: p.status,
    workspaceId: p.workspaceId,
    workspaceName: p.workspace.name,
    workspaceRoomId: p.workspaceRoomId,
    ownership,
    boardCount: Math.max(p.boardCount, p._count.boards),
    taskCount: p._count.tasks,
    completedTaskCount: p.tasks.length,
    createdBy: p.ownerId,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    isFavourite: p.favourites.some((f) => f.userId === currentUserId),
    currentUserRole: me?.role ?? 'Editor',
    members,
  };
}

export async function assertProjectAccess(
  projectId: string,
  userId: string,
): Promise<
  | { errorStatus: 404 | 403; message: string }
  | { project: LoadedProject; role: string }
> {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: projectInclude,
  });
  if (!project) {
    return { errorStatus: 404 as const, message: 'Project not found.' };
  }

  const direct = project.members.find((m) => m.userId === userId);
  const wsMem = project.workspace.members.find((m) => m.userId === userId);
  if (!direct && !wsMem) {
    return { errorStatus: 403 as const, message: 'You do not have access to this project.' };
  }

  const role = direct
    ? direct.role
    : wsMem?.role === 'Owner'
      ? 'Owner'
      : 'Editor';

  return { project, role };
}

function seedYDocBytes(config: ReturnType<typeof buildStarterBoardConfiguration>): Buffer {
  const doc = new Y.Doc();
  doc.transact(() => {
    const elMap = doc.getMap<Y.Map<unknown>>('elements');
    const connMap = doc.getMap<Y.Map<unknown>>('connectors');
    for (const el of config.elements) {
      const yEl = new Y.Map<unknown>();
      yEl.set('id', el.id);
      yEl.set('type', el.type);
      yEl.set('x', el.x);
      yEl.set('y', el.y);
      yEl.set('width', el.width);
      yEl.set('height', el.height);
      const yText = new Y.Text();
      if (el.text) yText.insert(0, el.text);
      yEl.set('text', yText);
      yEl.set('color', el.color);
      if ('shapeKind' in el && el.shapeKind) yEl.set('shapeKind', el.shapeKind);
      elMap.set(el.id, yEl);
    }
    for (const c of config.connectors) {
      const yC = new Y.Map<unknown>();
      yC.set('id', c.id);
      yC.set('fromId', c.fromId);
      yC.set('toId', c.toId);
      if (c.label) yC.set('label', c.label);
      connMap.set(c.id, yC);
    }
  }, 'seed');
  const bytes = Buffer.from(Y.encodeStateAsUpdate(doc));
  doc.destroy();
  return bytes;
}

// ---------------------------------------------------------------------------
// Projects CRUD
// ---------------------------------------------------------------------------
projectRouter.get('/projects', async (req, res) => {
  try {
    const userId = req.session.userId!;
    const search = req.query.search?.toString().trim().toLowerCase() ?? '';
    const templateFilter = (req.query.templateType ?? req.query.template)?.toString();
    const statusFilter = req.query.status?.toString();
    const workspaceFilter = req.query.workspaceId?.toString();
    const ownershipFilter = req.query.ownership?.toString();
    const starredFilter = req.query.starred?.toString();
    const sortBy = req.query.sortBy?.toString() ?? 'updatedAt';

    const projects = await prisma.project.findMany({
      where: {
        OR: [
          { members: { some: { userId } } },
          { workspace: { members: { some: { userId } } } },
        ],
        ...(templateFilter ? { templateType: templateFilter } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(workspaceFilter && workspaceFilter !== 'all' ? { workspaceId: workspaceFilter } : {}),
        ...(starredFilter === 'true' ? { favourites: { some: { userId } } } : {}),
      },
      include: projectInclude,
      orderBy:
        sortBy === 'name'
          ? { name: 'asc' }
          : sortBy === 'createdAt'
            ? { createdAt: 'desc' }
            : { updatedAt: 'desc' },
    });

    let mapped = projects.map((p) => mapProjectDTO(p, userId));
    if (ownershipFilter === 'personal' || ownershipFilter === 'shared') {
      mapped = mapped.filter((p) => p.ownership === ownershipFilter);
    }
    if (search) {
      mapped = mapped.filter(
        (p) =>
          p.name.toLowerCase().includes(search) ||
          p.description.toLowerCase().includes(search),
      );
    }

    res.json({ success: true, data: mapped, message: 'Projects retrieved successfully' });
  } catch (error) {
    console.error('List projects error:', error);
    res.status(500).json({ success: false, message: 'Failed to load projects.' });
  }
});

projectRouter.post('/projects', async (req, res) => {
  try {
    const userId = req.session.userId!;
    const body = req.body as {
      name?: string;
      description?: string;
      templateType?: string;
      template?: string;
      status?: string;
      workspaceId?: string;
    };

    const name = (body.name ?? '').trim();
    if (name.length < 2) {
      res.status(400).json({ success: false, message: 'Project name must be at least 2 characters.' });
      return;
    }

    const templateType = body.templateType ?? body.template ?? 'blank';
    const description =
      (body.description ?? '').trim() ||
      `Collaborative ${templateType} workspace in DevStudio.`;
    const status = body.status ?? 'Active';

    let workspaceId = body.workspaceId;
    if (workspaceId) {
      const mem = await prisma.workspaceMember.findUnique({
        where: { workspaceId_userId: { workspaceId, userId } },
      });
      if (!mem) {
        res.status(403).json({ success: false, message: 'You are not a member of the selected workspace.' });
        return;
      }
    } else {
      const firstWs = await prisma.workspaceMember.findFirst({
        where: { userId },
        orderBy: { joinedAt: 'asc' },
      });
      if (!firstWs) {
        const ws = await prisma.workspace.create({
          data: {
            id: `ws-${randomUUID().slice(0, 8)}`,
            name: 'Personal Workspace',
            ownerId: userId,
            slug: `ws-${randomUUID().slice(0, 6)}`,
            tier: 'Personal',
            members: { create: { userId, role: 'Owner' } },
          },
        });
        workspaceId = ws.id;
      } else {
        workspaceId = firstWs.workspaceId;
      }
    }

    const projectId = `proj-${randomUUID().slice(0, 8)}`;
    const roomId = `room-${randomUUID().slice(0, 12)}`;
    const starterConfig = buildStarterBoardConfiguration(templateType, name);
    const starterBytes = seedYDocBytes(starterConfig);

    const created = await prisma.project.create({
      data: {
        id: projectId,
        name,
        description,
        templateType,
        status,
        workspaceId,
        workspaceRoomId: roomId,
        boardCount: 1,
        ownerId: userId,
        members: { create: { userId, role: 'Owner' } },
        boards: {
          create: {
            name: 'Main Collaboration Board',
            configuration: JSON.stringify(starterConfig),
            yjsState: starterBytes,
            version: 1,
            versions: {
              create: {
                versionNumber: 1,
                createdBy: userId,
                label: `Initial ${templateType} template`,
                snapshot: starterBytes,
                elementsJson: JSON.stringify(starterConfig.elements),
              },
            },
          },
        },
      },
      include: projectInclude,
    });

    await recordWorkspaceActivity({
      userId,
      workspaceId,
      projectId: created.id,
      description: `Created project "${created.name}" (${templateType})`,
    });

    res.status(201).json({
      success: true,
      data: mapProjectDTO(created, userId),
      message: 'Project created successfully',
    });
  } catch (error) {
    console.error('Create project error:', error);
    res.status(500).json({ success: false, message: 'Failed to create project.' });
  }
});

projectRouter.post('/projects/join', async (req, res) => {
  try {
    const userId = req.session.userId!;
    const { inviteCodeOrUrl, token } = req.body as {
      inviteCodeOrUrl?: string;
      token?: string;
    };
    const rawToken = extractToken(inviteCodeOrUrl ?? token ?? '');
    if (rawToken.length < 8) {
      res.status(400).json({ success: false, message: 'Invalid invitation link or token.' });
      return;
    }

    const inv = await prisma.invitation.findUnique({
      where: { tokenHash: hashToken(rawToken) },
      include: { project: true, workspace: true },
    });

    if (!inv || inv.expiresAt <= new Date()) {
      res.status(404).json({ success: false, message: 'Invitation token not found or expired.' });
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

    const targetProject = inv.projectId
      ? await prisma.project.findUnique({ where: { id: inv.projectId }, include: projectInclude })
      : await prisma.project.findFirst({ where: { workspaceId: inv.workspaceId }, include: projectInclude });

    if (!targetProject) {
      res.status(404).json({ success: false, message: 'Project not found.' });
      return;
    }

    res.json({
      success: true,
      data: {
        joined: true,
        alreadyMember: false,
        project: mapProjectDTO(targetProject, userId),
        message: `Joined "${targetProject.name}" successfully.`,
      },
      message: `Joined "${targetProject.name}" successfully.`,
    });
  } catch (error) {
    console.error('Join project error:', error);
    res.status(500).json({ success: false, message: 'Failed to join project.' });
  }
});

projectRouter.get('/projects/:id', async (req, res) => {
  try {
    const userId = req.session.userId!;
    const access = await assertProjectAccess(req.params.id, userId);
    if ('errorStatus' in access) {
      res.status(access.errorStatus).json({ success: false, message: access.message });
      return;
    }
    res.json({
      success: true,
      data: mapProjectDTO(access.project, userId),
      message: 'Project retrieved successfully',
    });
  } catch (error) {
    console.error('Get project error:', error);
    res.status(500).json({ success: false, message: 'Failed to load project.' });
  }
});

async function handleUpdateProject(req: import('express').Request, res: import('express').Response) {
  try {
    const userId = req.session.userId!;
    const access = await assertProjectAccess(String(req.params.id), userId);
    if ('errorStatus' in access) {
      res.status(access.errorStatus).json({ success: false, message: access.message });
      return;
    }

    const body = req.body as {
      name?: string;
      description?: string;
      status?: string;
      templateType?: string;
      isFavourite?: boolean;
      isStarred?: boolean;
    };

    const hasMeta =
      body.name !== undefined ||
      body.description !== undefined ||
      body.status !== undefined ||
      body.templateType !== undefined;

    if (hasMeta && access.role === 'Viewer') {
      res.status(403).json({ success: false, message: 'Viewers cannot edit project details.' });
      return;
    }

    const data: Record<string, unknown> = {};
    if (body.name !== undefined) {
      const clean = body.name.trim();
      if (clean.length < 2) {
        res.status(400).json({ success: false, message: 'Project name must be at least 2 characters.' });
        return;
      }
      data.name = clean;
    }
    if (body.description !== undefined) data.description = body.description.trim();
    if (body.status !== undefined) data.status = body.status;
    if (body.templateType !== undefined) data.templateType = body.templateType;

    const fav = body.isFavourite ?? body.isStarred;
    const updated = await prisma.$transaction(async (tx) => {
      if (fav === true) {
        await tx.projectFavourite.upsert({
          where: { projectId_userId: { projectId: access.project.id, userId } },
          create: { projectId: access.project.id, userId },
          update: {},
        });
      } else if (fav === false) {
        await tx.projectFavourite.deleteMany({
          where: { projectId: access.project.id, userId },
        });
      }

      if (Object.keys(data).length > 0) {
        return tx.project.update({
          where: { id: access.project.id },
          data,
          include: projectInclude,
        });
      }
      return tx.project.findUniqueOrThrow({
        where: { id: access.project.id },
        include: projectInclude,
      });
    });

    res.json({
      success: true,
      data: mapProjectDTO(updated, userId),
      message: 'Project updated successfully',
    });
  } catch (error) {
    console.error('Update project error:', error);
    res.status(500).json({ success: false, message: 'Failed to update project.' });
  }
}

projectRouter.patch('/projects/:id', handleUpdateProject);
projectRouter.put('/projects/:id', handleUpdateProject);

projectRouter.delete('/projects/:id', async (req, res) => {
  try {
    const userId = req.session.userId!;
    const access = await assertProjectAccess(req.params.id, userId);
    if ('errorStatus' in access) {
      res.status(access.errorStatus).json({ success: false, message: access.message });
      return;
    }

    if (access.role !== 'Owner' && access.project.ownerId !== userId) {
      res.status(403).json({ success: false, message: 'Only the project owner can delete this project.' });
      return;
    }

    await prisma.project.delete({ where: { id: access.project.id } });
    await recordWorkspaceActivity({
      userId,
      workspaceId: access.project.workspaceId,
      description: `Deleted project "${access.project.name}"`,
    });

    res.json({
      success: true,
      data: { deletedId: access.project.id },
      message: 'Project deleted successfully',
    });
  } catch (error) {
    console.error('Delete project error:', error);
    res.status(500).json({ success: false, message: 'Failed to delete project.' });
  }
});

projectRouter.get('/projects/:id/members', async (req, res) => {
  try {
    const userId = req.session.userId!;
    const access = await assertProjectAccess(req.params.id, userId);
    if ('errorStatus' in access) {
      res.status(access.errorStatus).json({ success: false, message: access.message });
      return;
    }
    const dto = mapProjectDTO(access.project, userId);
    res.json({ success: true, data: dto.members, message: 'Members retrieved' });
  } catch (error) {
    console.error('Get project members error:', error);
    res.status(500).json({ success: false, message: 'Failed to load members.' });
  }
});

projectRouter.post('/projects/:id/members', async (req, res) => {
  try {
    const userId = req.session.userId!;
    const access = await assertProjectAccess(req.params.id, userId);
    if ('errorStatus' in access) {
      res.status(access.errorStatus).json({ success: false, message: access.message });
      return;
    }
    if (access.role !== 'Owner' && access.role !== 'Editor') {
      res.status(403).json({ success: false, message: 'Only Owners and Editors can add members.' });
      return;
    }

    const { email, role = 'Editor' } = req.body as { email?: string; role?: string };
    const cleanEmail = (email ?? '').trim().toLowerCase();
    const targetUser = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (!targetUser) {
      res.status(404).json({ success: false, message: `No user found with email "${cleanEmail}".` });
      return;
    }

    const validRole = role === 'Viewer' ? 'Viewer' : role === 'Owner' ? 'Owner' : 'Editor';
    const member = await prisma.projectMember.upsert({
      where: { projectId_userId: { projectId: access.project.id, userId: targetUser.id } },
      create: { projectId: access.project.id, userId: targetUser.id, role: validRole },
      update: { role: validRole },
    });

    res.status(201).json({ success: true, data: member, message: 'Member added to project' });
  } catch (error) {
    console.error('Add project member error:', error);
    res.status(500).json({ success: false, message: 'Failed to add member.' });
  }
});

projectRouter.post('/projects/:id/invitations', async (req, res) => {
  try {
    const userId = req.session.userId!;
    const access = await assertProjectAccess(req.params.id, userId);
    if ('errorStatus' in access) {
      res.status(access.errorStatus).json({ success: false, message: access.message });
      return;
    }
    if (access.role === 'Viewer') {
      res.status(403).json({ success: false, message: 'Viewers cannot create invitations.' });
      return;
    }

    const { role = 'Editor', email } = req.body as { role?: string; email?: string };
    const rawToken = `ds_inv_${randomBytes(24).toString('base64url')}`;
    const inv = await prisma.invitation.create({
      data: {
        workspaceId: access.project.workspaceId,
        projectId: access.project.id,
        email: email?.trim().toLowerCase() || `invite-${randomUUID().slice(0, 6)}@devstudio.local`,
        role: role === 'Viewer' ? 'Viewer' : 'Editor',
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
        projectId: access.project.id,
        token: rawToken,
        inviteUrl: `${appUrl}/?invite=${encodeURIComponent(rawToken)}`,
        role: inv.role,
        expiresAt: inv.expiresAt.toISOString(),
      },
      message: 'Project invitation created',
    });
  } catch (error) {
    console.error('Create project invitation error:', error);
    res.status(500).json({ success: false, message: 'Failed to create invitation.' });
  }
});

projectRouter.get('/projects/:id/workspace', async (req, res) => {
  try {
    const userId = req.session.userId!;
    const access = await assertProjectAccess(req.params.id, userId);
    if ('errorStatus' in access) {
      res.status(access.errorStatus).json({ success: false, message: access.message });
      return;
    }
    res.json({
      success: true,
      data: {
        workspaceId: access.project.workspaceId,
        projectId: access.project.id,
        roomId: access.project.workspaceRoomId,
        documentKey: `doc-${access.project.id}`,
        templateType: access.project.templateType,
        collaboration: {
          engine: 'yjs',
          transport: 'y-websocket',
          websocketPath: `/ws/collab?room=${encodeURIComponent(access.project.workspaceRoomId)}`,
          offlinePersistence: 'indexeddb',
          undoManager: 'Y.UndoManager',
        },
        status: 'ready',
        createdAt: access.project.createdAt.toISOString(),
        updatedAt: access.project.updatedAt.toISOString(),
      },
      message: 'Workspace config retrieved',
    });
  } catch (error) {
    console.error('Get project workspace error:', error);
    res.status(500).json({ success: false, message: 'Failed to load workspace config.' });
  }
});

// ---------------------------------------------------------------------------
// Boards, Versions, Conflicts
// ---------------------------------------------------------------------------
function mapBoard(b: {
  id: string;
  name: string;
  projectId: string;
  configuration: string;
  createdAt: Date;
  updatedAt: Date;
}) {
  let configuration = { elements: [], connectors: [], viewport: { x: 0, y: 0, zoom: 1 } };
  try {
    configuration = JSON.parse(b.configuration) as typeof configuration;
  } catch {
    // Keep default
  }
  return {
    id: b.id,
    name: b.name,
    projectId: b.projectId,
    configuration,
    createdAt: b.createdAt.toISOString(),
    updatedAt: b.updatedAt.toISOString(),
  };
}

projectRouter.get('/projects/:id/boards', async (req, res) => {
  try {
    const userId = req.session.userId!;
    const access = await assertProjectAccess(req.params.id, userId);
    if ('errorStatus' in access) {
      res.status(access.errorStatus).json({ success: false, message: access.message });
      return;
    }

    let boards = await prisma.boardDocument.findMany({
      where: { projectId: access.project.id },
      orderBy: { createdAt: 'asc' },
    });

    if (boards.length === 0) {
      const cfg = buildStarterBoardConfiguration(
        access.project.templateType,
        access.project.name,
      );
      const created = await prisma.boardDocument.create({
        data: {
          name: 'Main Collaboration Board',
          projectId: access.project.id,
          configuration: JSON.stringify(cfg),
          yjsState: seedYDocBytes(cfg),
        },
      });
      boards = [created];
    }

    res.json({ success: true, data: boards.map(mapBoard), message: 'Boards retrieved' });
  } catch (error) {
    console.error('List boards error:', error);
    res.status(500).json({ success: false, message: 'Failed to load boards.' });
  }
});

projectRouter.post('/projects/:id/boards', async (req, res) => {
  try {
    const userId = req.session.userId!;
    const access = await assertProjectAccess(req.params.id, userId);
    if ('errorStatus' in access) {
      res.status(access.errorStatus).json({ success: false, message: access.message });
      return;
    }
    if (access.role === 'Viewer') {
      res.status(403).json({ success: false, message: 'Viewers cannot create boards.' });
      return;
    }

    const { name = 'Untitled Board', configuration } = req.body as {
      name?: string;
      configuration?: ReturnType<typeof buildStarterBoardConfiguration>;
    };
    const cfg = configuration ?? { elements: [], connectors: [], viewport: { x: 0, y: 0, zoom: 1 } };

    const created = await prisma.boardDocument.create({
      data: {
        name: name.trim() || 'Untitled Board',
        projectId: access.project.id,
        configuration: JSON.stringify(cfg),
        yjsState: seedYDocBytes(cfg),
      },
    });

    res.status(201).json({ success: true, data: mapBoard(created), message: 'Board created' });
  } catch (error) {
    console.error('Create board error:', error);
    res.status(500).json({ success: false, message: 'Failed to create board.' });
  }
});

projectRouter.patch('/boards/:boardId', async (req, res) => {
  try {
    const userId = req.session.userId!;
    const board = await prisma.boardDocument.findUnique({ where: { id: req.params.boardId } });
    if (!board) {
      res.status(404).json({ success: false, message: 'Board not found.' });
      return;
    }
    const access = await assertProjectAccess(board.projectId, userId);
    if ('errorStatus' in access) {
      res.status(access.errorStatus).json({ success: false, message: access.message });
      return;
    }
    if (access.role === 'Viewer') {
      res.status(403).json({ success: false, message: 'Viewers cannot edit boards.' });
      return;
    }

    const { name, configuration } = req.body as {
      name?: string;
      configuration?: ReturnType<typeof buildStarterBoardConfiguration>;
    };
    const data: Record<string, unknown> = {};
    if (name !== undefined) data.name = name.trim() || board.name;
    if (configuration !== undefined) {
      data.configuration = JSON.stringify(configuration);
      data.yjsState = seedYDocBytes(configuration);
      data.version = { increment: 1 };
    }

    const updated = await prisma.boardDocument.update({
      where: { id: board.id },
      data,
    });

    await prisma.project.update({
      where: { id: board.projectId },
      data: { updatedAt: new Date() },
    });

    res.json({ success: true, data: mapBoard(updated), message: 'Board saved' });
  } catch (error) {
    console.error('Save board error:', error);
    res.status(500).json({ success: false, message: 'Failed to save board.' });
  }
});

projectRouter.delete('/boards/:boardId', async (req, res) => {
  try {
    const userId = req.session.userId!;
    const board = await prisma.boardDocument.findUnique({ where: { id: req.params.boardId } });
    if (!board) {
      res.status(404).json({ success: false, message: 'Board not found.' });
      return;
    }
    const access = await assertProjectAccess(board.projectId, userId);
    if ('errorStatus' in access) {
      res.status(access.errorStatus).json({ success: false, message: access.message });
      return;
    }
    if (access.role === 'Viewer') {
      res.status(403).json({ success: false, message: 'Viewers cannot delete boards.' });
      return;
    }

    await prisma.boardDocument.delete({ where: { id: board.id } });
    res.json({ success: true, data: { deletedId: board.id }, message: 'Board deleted' });
  } catch (error) {
    console.error('Delete board error:', error);
    res.status(500).json({ success: false, message: 'Failed to delete board.' });
  }
});

projectRouter.get('/boards/:boardId/conflicts', async (req, res) => {
  try {
    const userId = req.session.userId!;
    const board = await prisma.boardDocument.findUnique({ where: { id: req.params.boardId } });
    if (!board) {
      res.status(404).json({ success: false, message: 'Board not found.' });
      return;
    }
    const access = await assertProjectAccess(board.projectId, userId);
    if ('errorStatus' in access) {
      res.status(access.errorStatus).json({ success: false, message: access.message });
      return;
    }

    const records = await prisma.conflictRecord.findMany({
      where: { documentId: board.id, status: 'open' },
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      success: true,
      data: records.map((r) => ({
        id: r.id,
        documentId: r.documentId,
        boardId: board.id,
        projectId: r.projectId,
        elementId: r.elementId,
        conflictType: r.conflictType,
        status: r.status,
        versionA: {
          userId: r.versionAUserId,
          userName: r.versionAUserName,
          timestamp: r.versionATimestamp.toISOString(),
          element: JSON.parse(r.versionAJson) as unknown,
        },
        versionB: {
          userId: r.versionBUserId,
          userName: r.versionBUserName,
          timestamp: r.versionBTimestamp.toISOString(),
          element: JSON.parse(r.versionBJson) as unknown,
        },
        createdAt: r.createdAt.toISOString(),
        resolvedAt: r.resolvedAt ? r.resolvedAt.toISOString() : null,
      })),
      message: 'Conflicts retrieved',
    });
  } catch (error) {
    console.error('List conflicts error:', error);
    res.status(500).json({ success: false, message: 'Failed to load conflicts.' });
  }
});

projectRouter.post('/boards/:boardId/conflicts/:conflictId/resolve', async (req, res) => {
  try {
    const userId = req.session.userId!;
    const board = await prisma.boardDocument.findUnique({ where: { id: req.params.boardId } });
    if (!board) {
      res.status(404).json({ success: false, message: 'Board not found.' });
      return;
    }
    const access = await assertProjectAccess(board.projectId, userId);
    if ('errorStatus' in access) {
      res.status(access.errorStatus).json({ success: false, message: access.message });
      return;
    }
    if (access.role === 'Viewer') {
      res.status(403).json({ success: false, message: 'Viewers cannot resolve conflicts.' });
      return;
    }

    const { strategy, mergedElement } = req.body as {
      strategy: 'keep-a' | 'keep-b' | 'smart-merge';
      mergedElement?: unknown;
    };

    const conflict = await prisma.conflictRecord.findUnique({
      where: { id: req.params.conflictId },
    });
    if (!conflict) {
      res.status(404).json({ success: false, message: 'Conflict not found.' });
      return;
    }

    const finalElement =
      strategy === 'keep-a'
        ? JSON.parse(conflict.versionAJson)
        : strategy === 'keep-b'
          ? JSON.parse(conflict.versionBJson)
          : mergedElement ?? JSON.parse(conflict.versionBJson);

    await prisma.$transaction([
      prisma.conflictRecord.update({
        where: { id: conflict.id },
        data: { status: 'resolved', resolvedAt: new Date() },
      }),
      prisma.conflictResolution.create({
        data: {
          conflictId: conflict.id,
          resolvedBy: userId,
          strategy,
          mergedElementJson: JSON.stringify(finalElement),
        },
      }),
    ]);

    res.json({
      success: true,
      data: { resolvedConflictId: conflict.id, mergedElement: finalElement },
      message: 'All selected changes have been synchronized.',
    });
  } catch (error) {
    console.error('Resolve conflict error:', error);
    res.status(500).json({ success: false, message: 'Failed to resolve conflict.' });
  }
});

projectRouter.get('/boards/:boardId/versions', async (req, res) => {
  try {
    const userId = req.session.userId!;
    const board = await prisma.boardDocument.findUnique({ where: { id: req.params.boardId } });
    if (!board) {
      res.status(404).json({ success: false, message: 'Board not found.' });
      return;
    }
    const access = await assertProjectAccess(board.projectId, userId);
    if ('errorStatus' in access) {
      res.status(access.errorStatus).json({ success: false, message: access.message });
      return;
    }

    const versions = await prisma.documentVersion.findMany({
      where: { documentId: board.id },
      select: {
        id: true,
        versionNumber: true,
        createdBy: true,
        label: true,
        elementsJson: true,
        createdAt: true,
      },
      orderBy: { versionNumber: 'desc' },
      take: 25,
    });

    res.json({ success: true, data: versions, message: 'Versions retrieved' });
  } catch (error) {
    console.error('List versions error:', error);
    res.status(500).json({ success: false, message: 'Failed to load versions.' });
  }
});

projectRouter.post('/boards/:boardId/restore', async (req, res) => {
  try {
    const userId = req.session.userId!;
    const board = await prisma.boardDocument.findUnique({ where: { id: req.params.boardId } });
    if (!board) {
      res.status(404).json({ success: false, message: 'Board not found.' });
      return;
    }
    const access = await assertProjectAccess(board.projectId, userId);
    if ('errorStatus' in access) {
      res.status(access.errorStatus).json({ success: false, message: access.message });
      return;
    }
    if (access.role === 'Viewer') {
      res.status(403).json({ success: false, message: 'Viewers cannot restore versions.' });
      return;
    }

    const { versionId } = req.body as { versionId?: string };
    const target = await prisma.documentVersion.findFirst({
      where: { id: versionId, documentId: board.id },
    });
    if (!target) {
      res.status(404).json({ success: false, message: 'Version not found.' });
      return;
    }

    const latest = await prisma.documentVersion.findFirst({
      where: { documentId: board.id },
      orderBy: { versionNumber: 'desc' },
    });

    await prisma.documentVersion.create({
      data: {
        documentId: board.id,
        versionNumber: (latest?.versionNumber ?? 1) + 1,
        createdBy: userId,
        label: `Auto-backup before restoring v${target.versionNumber}`,
        snapshot: board.yjsState ?? Buffer.alloc(0),
        elementsJson: target.elementsJson,
      },
    });

    await prisma.boardDocument.update({
      where: { id: board.id },
      data: { yjsState: target.snapshot },
    });

    res.json({
      success: true,
      data: { restoredVersionNumber: target.versionNumber },
      message: `Restored to v${target.versionNumber}`,
    });
  } catch (error) {
    console.error('Restore version error:', error);
    res.status(500).json({ success: false, message: 'Failed to restore version.' });
  }
});

// ---------------------------------------------------------------------------
// Tasks & Comments
// ---------------------------------------------------------------------------
const taskInclude = {
  assignedUser: {
    select: { id: true, name: true, email: true, avatarColor: true, avatarUrl: true },
  },
  _count: { select: { comments: true } },
} as const;

function mapTask(t: NonNullable<Awaited<ReturnType<typeof prisma.task.findFirst<{ include: typeof taskInclude }>>>>) {
  return {
    id: t.id,
    title: t.title,
    description: t.description,
    projectId: t.projectId,
    assignedUserId: t.assignedUserId,
    assignedUser: t.assignedUser
      ? {
          id: t.assignedUser.id,
          fullName: t.assignedUser.name,
          email: t.assignedUser.email,
          avatarColor: t.assignedUser.avatarColor,
          profilePicture: t.assignedUser.avatarUrl,
        }
      : null,
    priority: t.priority,
    status: t.status,
    dueDate: t.dueDate ? t.dueDate.toISOString() : null,
    position: t.position,
    commentCount: t._count.comments,
    createdBy: t.createdBy,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  };
}

projectRouter.get('/projects/:id/tasks', async (req, res) => {
  try {
    const userId = req.session.userId!;
    const access = await assertProjectAccess(req.params.id, userId);
    if ('errorStatus' in access) {
      res.status(access.errorStatus).json({ success: false, message: access.message });
      return;
    }
    const tasks = await prisma.task.findMany({
      where: { projectId: access.project.id },
      include: taskInclude,
      orderBy: [{ position: 'asc' }, { createdAt: 'desc' }],
    });
    res.json({ success: true, data: tasks.map(mapTask), message: 'Tasks retrieved' });
  } catch (error) {
    console.error('List tasks error:', error);
    res.status(500).json({ success: false, message: 'Failed to load tasks.' });
  }
});

projectRouter.post('/projects/:id/tasks', async (req, res) => {
  try {
    const userId = req.session.userId!;
    const access = await assertProjectAccess(req.params.id, userId);
    if ('errorStatus' in access) {
      res.status(access.errorStatus).json({ success: false, message: access.message });
      return;
    }
    if (access.role === 'Viewer') {
      res.status(403).json({ success: false, message: 'Viewers cannot create tasks.' });
      return;
    }

    const { title, description = '', assignedUserId, priority = 'Medium', status = 'To Do', dueDate } = req.body as {
      title?: string;
      description?: string;
      assignedUserId?: string | null;
      priority?: string;
      status?: string;
      dueDate?: string | null;
    };

    const cleanTitle = (title ?? '').trim();
    if (cleanTitle.length < 2) {
      res.status(400).json({ success: false, message: 'Task title must be at least 2 characters.' });
      return;
    }

    const count = await prisma.task.count({ where: { projectId: access.project.id } });
    const created = await prisma.task.create({
      data: {
        title: cleanTitle,
        description: description.trim(),
        projectId: access.project.id,
        assignedUserId: assignedUserId ?? null,
        priority,
        status,
        dueDate: dueDate ? new Date(dueDate) : null,
        position: count,
        createdBy: userId,
      },
      include: taskInclude,
    });

    await recordWorkspaceActivity({
      userId,
      workspaceId: access.project.workspaceId,
      projectId: access.project.id,
      description: `Created task "${created.title}"`,
    });

    res.status(201).json({ success: true, data: mapTask(created), message: 'Task created' });
  } catch (error) {
    console.error('Create task error:', error);
    res.status(500).json({ success: false, message: 'Failed to create task.' });
  }
});

projectRouter.patch('/tasks/:taskId', async (req, res) => {
  try {
    const userId = req.session.userId!;
    const existing = await prisma.task.findUnique({ where: { id: req.params.taskId } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Task not found.' });
      return;
    }
    const access = await assertProjectAccess(existing.projectId, userId);
    if ('errorStatus' in access) {
      res.status(access.errorStatus).json({ success: false, message: access.message });
      return;
    }
    if (access.role === 'Viewer') {
      res.status(403).json({ success: false, message: 'Viewers cannot update tasks.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const data: Record<string, unknown> = {};
    if (typeof body.title === 'string') data.title = body.title.trim();
    if (typeof body.description === 'string') data.description = body.description.trim();
    if (body.assignedUserId !== undefined) data.assignedUserId = body.assignedUserId;
    if (typeof body.priority === 'string') data.priority = body.priority;
    if (typeof body.status === 'string') data.status = body.status;
    if (body.dueDate !== undefined) data.dueDate = body.dueDate ? new Date(String(body.dueDate)) : null;
    if (typeof body.position === 'number') data.position = body.position;

    const updated = await prisma.task.update({
      where: { id: existing.id },
      data,
      include: taskInclude,
    });

    res.json({ success: true, data: mapTask(updated), message: 'Task updated' });
  } catch (error) {
    console.error('Update task error:', error);
    res.status(500).json({ success: false, message: 'Failed to update task.' });
  }
});

projectRouter.delete('/tasks/:taskId', async (req, res) => {
  try {
    const userId = req.session.userId!;
    const existing = await prisma.task.findUnique({ where: { id: req.params.taskId } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Task not found.' });
      return;
    }
    const access = await assertProjectAccess(existing.projectId, userId);
    if ('errorStatus' in access) {
      res.status(access.errorStatus).json({ success: false, message: access.message });
      return;
    }
    if (access.role === 'Viewer') {
      res.status(403).json({ success: false, message: 'Viewers cannot delete tasks.' });
      return;
    }

    await prisma.task.delete({ where: { id: existing.id } });
    res.json({ success: true, data: { deletedId: existing.id }, message: 'Task deleted' });
  } catch (error) {
    console.error('Delete task error:', error);
    res.status(500).json({ success: false, message: 'Failed to delete task.' });
  }
});

projectRouter.get('/tasks/:taskId/comments', async (req, res) => {
  try {
    const userId = req.session.userId!;
    const task = await prisma.task.findUnique({ where: { id: req.params.taskId } });
    if (!task) {
      res.status(404).json({ success: false, message: 'Task not found.' });
      return;
    }
    const access = await assertProjectAccess(task.projectId, userId);
    if ('errorStatus' in access) {
      res.status(access.errorStatus).json({ success: false, message: access.message });
      return;
    }

    const comments = await prisma.comment.findMany({
      where: { taskId: task.id },
      include: { user: true },
      orderBy: { createdAt: 'asc' },
    });

    res.json({
      success: true,
      data: comments.map((c) => ({
        id: c.id,
        taskId: c.taskId,
        userId: c.userId,
        authorName: c.user.name,
        authorAvatarColor: c.user.avatarColor,
        authorProfilePicture: c.user.avatarUrl,
        content: c.content,
        createdAt: c.createdAt.toISOString(),
      })),
      message: 'Comments retrieved',
    });
  } catch (error) {
    console.error('List comments error:', error);
    res.status(500).json({ success: false, message: 'Failed to load comments.' });
  }
});

projectRouter.post('/tasks/:taskId/comments', async (req, res) => {
  try {
    const userId = req.session.userId!;
    const task = await prisma.task.findUnique({ where: { id: req.params.taskId } });
    if (!task) {
      res.status(404).json({ success: false, message: 'Task not found.' });
      return;
    }
    const access = await assertProjectAccess(task.projectId, userId);
    if ('errorStatus' in access) {
      res.status(access.errorStatus).json({ success: false, message: access.message });
      return;
    }

    const content = ((req.body as { content?: string }).content ?? '').trim();
    if (!content) {
      res.status(400).json({ success: false, message: 'Comment cannot be empty.' });
      return;
    }

    const created = await prisma.comment.create({
      data: { taskId: task.id, userId, content },
      include: { user: true },
    });

    res.status(201).json({
      success: true,
      data: {
        id: created.id,
        taskId: created.taskId,
        userId: created.userId,
        authorName: created.user.name,
        authorAvatarColor: created.user.avatarColor,
        authorProfilePicture: created.user.avatarUrl,
        content: created.content,
        createdAt: created.createdAt.toISOString(),
      },
      message: 'Comment posted',
    });
  } catch (error) {
    console.error('Create comment error:', error);
    res.status(500).json({ success: false, message: 'Failed to post comment.' });
  }
});

projectRouter.delete('/comments/:commentId', async (req, res) => {
  try {
    const userId = req.session.userId!;
    const existing = await prisma.comment.findUnique({ where: { id: req.params.commentId } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Comment not found.' });
      return;
    }
    if (existing.userId !== userId) {
      res.status(403).json({ success: false, message: 'You can only delete your own comments.' });
      return;
    }
    await prisma.comment.delete({ where: { id: existing.id } });
    res.json({ success: true, data: { deletedId: existing.id }, message: 'Comment deleted' });
  } catch (error) {
    console.error('Delete comment error:', error);
    res.status(500).json({ success: false, message: 'Failed to delete comment.' });
  }
});
