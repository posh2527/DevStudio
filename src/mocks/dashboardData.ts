import type {
  Collaborator,
  NotificationItem,
  Project,
  TemplateDefinition,
  User,
  Workspace,
} from '../types';

const now = Date.now();
const hoursAgo = (hours: number) => new Date(now - hours * 3600_000).toISOString();
const daysAgo = (days: number) => new Date(now - days * 86400_000).toISOString();

export const MOCK_CURRENT_USER: User = {
  id: 'usr-01',
  name: 'Aarav Mehta',
  email: 'aarav.mehta@devstudio.local',
  title: 'Staff Systems Engineer',
  initials: 'AM',
  avatarColor: '#6366F1',
};

export const MOCK_WORKSPACES: Workspace[] = [
  {
    id: 'ws-core',
    name: 'Core Engineering',
    slug: 'core-engineering',
    tier: 'Team Preview',
    memberCount: 6,
  },
  {
    id: 'ws-design',
    name: 'Product & Systems',
    slug: 'product-systems',
    tier: 'Team Preview',
    memberCount: 4,
  },
  {
    id: 'ws-personal',
    name: 'Personal Sandbox',
    slug: 'personal-sandbox',
    tier: 'Local',
    memberCount: 1,
  },
];

export const MOCK_COLLABORATORS: Collaborator[] = [
  {
    id: 'col-01',
    name: 'Aarav Mehta',
    email: 'aarav.mehta@devstudio.local',
    role: 'Owner',
    initials: 'AM',
    avatarColor: '#6366F1',
  },
  {
    id: 'col-02',
    name: 'Elena Rostova',
    email: 'elena.r@devstudio.local',
    role: 'Editor',
    initials: 'ER',
    avatarColor: '#8B5CF6',
  },
  {
    id: 'col-03',
    name: 'Marcus Chen',
    email: 'marcus.c@devstudio.local',
    role: 'Editor',
    initials: 'MC',
    avatarColor: '#0EA5E9',
  },
  {
    id: 'col-04',
    name: 'Priya Nair',
    email: 'priya.n@devstudio.local',
    role: 'Viewer',
    initials: 'PN',
    avatarColor: '#10B981',
  },
  {
    id: 'col-05',
    name: 'Liam O’Connor',
    email: 'liam.o@devstudio.local',
    role: 'Editor',
    initials: 'LO',
    avatarColor: '#F59E0B',
  },
];

export const TEMPLATE_DEFINITIONS: TemplateDefinition[] = [
  {
    id: 'blank',
    label: 'Blank Canvas',
    shortLabel: 'Blank',
    description: 'Start with an open spatial canvas and organize boards from scratch.',
  },
  {
    id: 'brainstorming',
    label: 'Brainstorming',
    shortLabel: 'Brainstorming',
    description: 'Sticky notes, requirement clusters, and structured mind maps.',
  },
  {
    id: 'architecture',
    label: 'System Architecture',
    shortLabel: 'Architecture',
    description: 'Microservice topologies, data pipelines, and API sequence blocks.',
  },
  {
    id: 'ui-wireframe',
    label: 'UI Wireframe',
    shortLabel: 'UI Wireframe',
    description: 'Low-fidelity mobile and desktop component flows and layouts.',
  },
  {
    id: 'presentation',
    label: 'Presentation',
    shortLabel: 'Presentation',
    description: '16:9 slide decks built directly from project boards, UI wireframes, and diagrams.',
  },
];

export const MOCK_PROJECTS: Project[] = [
  {
    id: 'proj-ecommerce',
    name: 'E-Commerce Platform',
    description:
      'Checkout service topology, inventory event bus, and storefront wireframe flows.',
    template: 'architecture',
    workspaceId: 'ws-core',
    ownership: 'shared',
    boardCount: 6,
    updatedAt: hoursAgo(2),
    createdAt: daysAgo(18),
    isStarred: true,
    collaborators: [
      MOCK_COLLABORATORS[0],
      MOCK_COLLABORATORS[1],
      MOCK_COLLABORATORS[2],
      MOCK_COLLABORATORS[3],
    ],
    inviteLink: null,
    isMock: true,
  },
  {
    id: 'proj-ai-learning',
    name: 'AI Learning Assistant',
    description:
      'Adaptive study roadmap mind maps, prompt evaluation pipeline, and mobile tutor UI.',
    template: 'brainstorming',
    workspaceId: 'ws-core',
    ownership: 'personal',
    boardCount: 4,
    updatedAt: hoursAgo(7),
    createdAt: daysAgo(12),
    isStarred: true,
    collaborators: [MOCK_COLLABORATORS[0]],
    inviteLink: null,
    isMock: true,
  },
  {
    id: 'proj-smart-campus',
    name: 'Smart Campus System',
    description:
      'IoT telemetry ingestion architecture, occupancy sensors, and facility admin console.',
    template: 'architecture',
    workspaceId: 'ws-core',
    ownership: 'shared',
    boardCount: 5,
    updatedAt: daysAgo(1),
    createdAt: daysAgo(24),
    isStarred: false,
    collaborators: [
      MOCK_COLLABORATORS[1],
      MOCK_COLLABORATORS[0],
      MOCK_COLLABORATORS[4],
    ],
    inviteLink: null,
    isMock: true,
  },
  {
    id: 'proj-mobile-banking',
    name: 'Mobile Banking Application',
    description:
      'Biometric onboarding screens, card freeze flows, and ledger state transitions.',
    template: 'ui-wireframe',
    workspaceId: 'ws-design',
    ownership: 'shared',
    boardCount: 8,
    updatedAt: daysAgo(2),
    createdAt: daysAgo(30),
    isStarred: true,
    collaborators: [
      MOCK_COLLABORATORS[0],
      MOCK_COLLABORATORS[2],
      MOCK_COLLABORATORS[3],
    ],
    inviteLink: null,
    isMock: true,
  },
  {
    id: 'proj-event-mesh',
    name: 'Distributed Event Mesh',
    description:
      'Partitioning strategy, dead-letter queue recovery notes, and consumer group diagrams.',
    template: 'brainstorming',
    workspaceId: 'ws-core',
    ownership: 'personal',
    boardCount: 3,
    updatedAt: daysAgo(4),
    createdAt: daysAgo(15),
    isStarred: false,
    collaborators: [MOCK_COLLABORATORS[0]],
    inviteLink: null,
    isMock: true,
  },
  {
    id: 'proj-design-tokens',
    name: 'Design System Kit v2',
    description:
      'Desktop shell components, dark-surface contrast tokens, and navigation patterns.',
    template: 'ui-wireframe',
    workspaceId: 'ws-design',
    ownership: 'personal',
    boardCount: 5,
    updatedAt: daysAgo(6),
    createdAt: daysAgo(21),
    isStarred: false,
    collaborators: [MOCK_COLLABORATORS[0], MOCK_COLLABORATORS[1]],
    inviteLink: null,
    isMock: true,
  },
  {
    id: 'proj-architecture-deck',
    name: 'Platform Architecture & UI Pitch',
    description:
      '16:9 stakeholder deck embedding backend service topologies and mobile UI wireframes.',
    template: 'presentation',
    workspaceId: 'ws-design',
    ownership: 'shared',
    boardCount: 4,
    updatedAt: hoursAgo(4),
    createdAt: daysAgo(5),
    isStarred: true,
    collaborators: [
      MOCK_COLLABORATORS[0],
      MOCK_COLLABORATORS[1],
      MOCK_COLLABORATORS[2],
    ],
    inviteLink: null,
    isMock: true,
  },
];

export const MOCK_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'notif-1',
    title: 'Sample Workspace Active',
    description:
      'Dashboard is running with local mock data. Changes persist in browser storage.',
    timestamp: 'Just now',
    read: false,
    isMock: true,
  },
  {
    id: 'notif-2',
    title: 'Design & Presentations Ready',
    description:
      'Create interactive UI wireframes and export 16:9 slide decks directly to PowerPoint (.pptx).',
    timestamp: 'Today',
    read: true,
    isMock: true,
  },
];
