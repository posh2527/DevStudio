import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { buildStarterBoardConfiguration } from '../server/templates';

const prisma = new PrismaClient();

export async function seedDefaultUser(client: PrismaClient = prisma) {
  const passwordHash = await bcrypt.hash('DevStudio123!', 10);

  const aarav = await client.user.upsert({
    where: { email: 'aarav.mehta@devstudio.local' },
    update: {},
    create: {
      id: 'usr-01',
      name: 'Aarav Mehta',
      email: 'aarav.mehta@devstudio.local',
      title: 'Staff Systems Engineer',
      passwordHash,
      avatarUrl: null,
      avatarColor: '#6366F1',
    },
  });

  const elena = await client.user.upsert({
    where: { email: 'elena.r@devstudio.local' },
    update: {},
    create: {
      id: 'usr-02',
      name: 'Elena Rostova',
      email: 'elena.r@devstudio.local',
      title: 'Principal Architect',
      passwordHash,
      avatarUrl: null,
      avatarColor: '#8B5CF6',
    },
  });

  const existingWs = await client.workspace.count();
  if (existingWs === 0) {
    await client.workspace.create({
      data: {
        id: 'ws-core',
        name: 'Core Engineering',
        description: 'Architecture planning, system design, and core platform sprints.',
        ownerId: aarav.id,
        slug: 'core-engineering',
        tier: 'Team Workspace',
        members: {
          create: [
            { userId: aarav.id, role: 'Owner' },
            { userId: elena.id, role: 'Admin' },
          ],
        },
      },
    });

    await client.workspace.create({
      data: {
        id: 'ws-personal',
        name: 'Personal Sandbox',
        description: 'Private brainstorming boards and early technical explorations.',
        ownerId: aarav.id,
        slug: 'personal-sandbox',
        tier: 'Personal',
        members: { create: [{ userId: aarav.id, role: 'Owner' }] },
      },
    });
  }

  const existingProjects = await client.project.count();
  if (existingProjects === 0) {
    const archCfg = buildStarterBoardConfiguration('architecture', 'E-Commerce Platform');
    await client.project.create({
      data: {
        id: 'proj-ecommerce',
        name: 'E-Commerce Platform',
        description: 'Checkout service topology, inventory event bus, and storefront flows.',
        templateType: 'architecture',
        status: 'Active',
        workspaceId: 'ws-core',
        workspaceRoomId: 'room-ecommerce',
        ownerId: aarav.id,
        members: {
          create: [
            { userId: aarav.id, role: 'Owner' },
            { userId: elena.id, role: 'Editor' },
          ],
        },
        favourites: { create: [{ userId: aarav.id }] },
        boards: {
          create: {
            name: 'Main Collaboration Board',
            configuration: JSON.stringify(archCfg),
          },
        },
      },
    });

    const bsCfg = buildStarterBoardConfiguration('brainstorming', 'AI Learning Assistant');
    await client.project.create({
      data: {
        id: 'proj-ai-learning',
        name: 'AI Learning Assistant',
        description: 'Adaptive study roadmap mind maps and requirement clusters.',
        templateType: 'brainstorming',
        status: 'Planning',
        workspaceId: 'ws-personal',
        workspaceRoomId: 'room-ai-learning',
        ownerId: aarav.id,
        members: { create: [{ userId: aarav.id, role: 'Owner' }] },
        boards: {
          create: {
            name: 'Main Collaboration Board',
            configuration: JSON.stringify(bsCfg),
          },
        },
      },
    });
  }
}

const isDirectExecution =
  process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js');

if (isDirectExecution) {
  seedDefaultUser()
    .then(async () => {
      console.log('Seeded default user: aarav.mehta@devstudio.local');
      await prisma.$disconnect();
    })
    .catch(async (error: unknown) => {
      console.error('Seed failed:', error);
      await prisma.$disconnect();
      process.exit(1);
    });
}
