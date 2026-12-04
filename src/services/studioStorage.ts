import { MOCK_COLLABORATORS, MOCK_CURRENT_USER } from '../mocks/dashboardData';
import type { Project } from '../types';
import type {
  ArchitecturePreset,
  ChatMessage,
  DesignComponentKind,
  DesignElement,
  PresentationSlide,
  ProjectStudioDocument,
  SlideElement,
  SlideElementKind,
  SlideThemeId,
} from '../types/studio';

const STUDIO_DOC_PREFIX = 'devstudio_studio_doc_v1_';

export const SLIDE_WIDTH = 960;
export const SLIDE_HEIGHT = 540;

export const SLIDE_THEMES: Record<
  SlideThemeId,
  {
    label: string;
    bg: string;
    surface: string;
    border: string;
    heading: string;
    body: string;
    accent: string;
  }
> = {
  midnight: {
    label: 'Midnight Dark',
    bg: '#0D1017',
    surface: '#161B26',
    border: '#272E40',
    heading: '#F1F3F9',
    body: '#A5B0C6',
    accent: '#6366F1',
  },
  obsidian: {
    label: 'Obsidian Terminal',
    bg: '#090A0F',
    surface: '#13151E',
    border: '#252938',
    heading: '#F8FAFC',
    body: '#94A3B8',
    accent: '#10B981',
  },
  'indigo-slate': {
    label: 'Indigo Gradient',
    bg: '#111328',
    surface: '#1A1F3D',
    border: '#31396B',
    heading: '#EEF2FF',
    body: '#C7D2FE',
    accent: '#818CF8',
  },
  'light-clean': {
    label: 'Clean Light',
    bg: '#F8FAFC',
    surface: '#FFFFFF',
    border: '#CBD5E1',
    heading: '#0F172A',
    body: '#475569',
    accent: '#4F46E5',
  },
};

export const ARCHITECTURE_PRESETS: ArchitecturePreset[] = [
  {
    id: 'arch-microservices',
    title: 'Core API & Event Mesh',
    subtitle: 'Gateway -> Auth / Orders -> Cache & Postgres',
    nodes: [
      { id: 'n1', label: 'API Gateway', kind: 'gateway', x: 30, y: 110 },
      { id: 'n2', label: 'Auth Service', kind: 'auth', x: 185, y: 40 },
      { id: 'n3', label: 'Order Worker', kind: 'service', x: 185, y: 175 },
      { id: 'n4', label: 'Redis Cache', kind: 'cache', x: 345, y: 40 },
      { id: 'n5', label: 'PostgreSQL', kind: 'database', x: 345, y: 175 },
    ],
    edges: [
      { from: 'n1', to: 'n2', label: 'JWT' },
      { from: 'n1', to: 'n3', label: 'REST' },
      { from: 'n2', to: 'n4', label: 'Session' },
      { from: 'n3', to: 'n5', label: 'ACID' },
    ],
  },
  {
    id: 'arch-realtime-sync',
    title: 'CRDT Offline-First Sync',
    subtitle: 'Local IndexedDB -> WebSocket -> Delta Merge',
    nodes: [
      { id: 's1', label: 'Client Canvas', kind: 'external', x: 30, y: 110 },
      { id: 's2', label: 'Local Store', kind: 'cache', x: 185, y: 40 },
      { id: 's3', label: 'Sync Gateway', kind: 'gateway', x: 185, y: 175 },
      { id: 's4', label: 'CRDT Engine', kind: 'service', x: 345, y: 110 },
    ],
    edges: [
      { from: 's1', to: 's2', label: 'Auto-save' },
      { from: 's1', to: 's3', label: 'WS Delta' },
      { from: 's3', to: 's4', label: 'Merge' },
    ],
  },
  {
    id: 'arch-iot-pipeline',
    title: 'Telemetry Ingestion Pipeline',
    subtitle: 'Sensors -> MQTT Broker -> Stream -> TimeSeries DB',
    nodes: [
      { id: 'i1', label: 'Edge Devices', kind: 'external', x: 30, y: 110 },
      { id: 'i2', label: 'Stream Broker', kind: 'gateway', x: 185, y: 110 },
      { id: 'i3', label: 'Alert Engine', kind: 'auth', x: 345, y: 40 },
      { id: 'i4', label: 'TimescaleDB', kind: 'database', x: 345, y: 175 },
    ],
    edges: [
      { from: 'i1', to: 'i2', label: 'MQTT' },
      { from: 'i2', to: 'i3', label: 'Events' },
      { from: 'i2', to: 'i4', label: 'Batch' },
    ],
  },
];

export function uid(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

export function createDesignComponent(
  kind: DesignComponentKind,
  x: number,
  y: number,
  zIndex: number,
  overrides?: Partial<DesignElement>,
): DesignElement {
  const base = {
    id: uid('des'),
    kind,
    x: Math.round(x),
    y: Math.round(y),
    zIndex,
    opacity: 100,
    authorId: MOCK_CURRENT_USER.id,
  };

  switch (kind) {
    case 'desktop-frame':
      return {
        ...base,
        name: 'Desktop Screen',
        width: 720,
        height: 460,
        text: 'Desktop App — 1440×900',
        fillColor: '#12151F',
        strokeColor: '#2E3448',
        textColor: '#9CA3B8',
        borderRadius: 12,
        fontSize: 12,
        fontWeight: 'medium',
        textAlign: 'left',
        ...overrides,
      };
    case 'mobile-frame':
      return {
        ...base,
        name: 'Mobile Screen',
        width: 310,
        height: 560,
        text: 'Mobile iOS — 375×812',
        fillColor: '#12151F',
        strokeColor: '#4F46E5',
        textColor: '#C7D2FE',
        borderRadius: 28,
        fontSize: 11,
        fontWeight: 'medium',
        textAlign: 'center',
        ...overrides,
      };
    case 'tablet-frame':
      return {
        ...base,
        name: 'Tablet Screen',
        width: 520,
        height: 400,
        text: 'Tablet — 768×1024',
        fillColor: '#12151F',
        strokeColor: '#3B4258',
        textColor: '#9CA3B8',
        borderRadius: 18,
        fontSize: 12,
        fontWeight: 'medium',
        textAlign: 'left',
        ...overrides,
      };
    case 'navbar':
      return {
        ...base,
        name: 'Navigation Bar',
        width: 680,
        height: 48,
        text: 'DevStudio App',
        subtext: 'Overview   Analytics   Settings',
        fillColor: '#191D2B',
        strokeColor: '#2B3145',
        textColor: '#F1F3F9',
        borderRadius: 8,
        fontSize: 13,
        fontWeight: 'semibold',
        textAlign: 'left',
        ...overrides,
      };
    case 'button':
      return {
        ...base,
        name: 'Button',
        width: 148,
        height: 38,
        text: 'Continue',
        fillColor: '#6366F1',
        strokeColor: '#818CF8',
        textColor: '#FFFFFF',
        borderRadius: 8,
        fontSize: 13,
        fontWeight: 'semibold',
        textAlign: 'center',
        variant: 'primary',
        ...overrides,
      };
    case 'input':
      return {
        ...base,
        name: 'Input Field',
        width: 248,
        height: 60,
        text: 'Email address',
        subtext: 'name@company.com',
        fillColor: '#0E1118',
        strokeColor: '#2E3448',
        textColor: '#CBD5E1',
        borderRadius: 8,
        fontSize: 12,
        fontWeight: 'medium',
        textAlign: 'left',
        ...overrides,
      };
    case 'card':
      return {
        ...base,
        name: 'Card Container',
        width: 260,
        height: 152,
        text: 'Feature Summary',
        subtext: 'Real-time metrics, card controls, and quick actions.',
        fillColor: '#171B27',
        strokeColor: '#2B3144',
        textColor: '#F1F3F9',
        borderRadius: 12,
        fontSize: 14,
        fontWeight: 'semibold',
        textAlign: 'left',
        ...overrides,
      };
    case 'text':
      return {
        ...base,
        name: 'Text Block',
        width: 240,
        height: 40,
        text: 'Welcome back to your workspace',
        fillColor: 'transparent',
        strokeColor: 'transparent',
        textColor: '#F1F3F9',
        borderRadius: 4,
        fontSize: 18,
        fontWeight: 'bold',
        textAlign: 'left',
        ...overrides,
      };
    case 'image':
      return {
        ...base,
        name: 'Image Placeholder',
        width: 220,
        height: 130,
        text: 'Hero Preview Asset',
        subtext: '16:9 Media',
        fillColor: '#141824',
        strokeColor: '#2E354B',
        textColor: '#8A94AC',
        borderRadius: 10,
        fontSize: 12,
        fontWeight: 'medium',
        textAlign: 'center',
        ...overrides,
      };
    case 'badge':
      return {
        ...base,
        name: 'Status Badge',
        width: 112,
        height: 28,
        text: 'Active • Synced',
        fillColor: '#10B98122',
        strokeColor: '#10B98166',
        textColor: '#6EE7B7',
        borderRadius: 999,
        fontSize: 11,
        fontWeight: 'semibold',
        textAlign: 'center',
        ...overrides,
      };
    case 'toggle':
      return {
        ...base,
        name: 'Toggle Switch',
        width: 196,
        height: 36,
        text: 'Biometric Sign-in',
        fillColor: '#161A25',
        strokeColor: '#2A3042',
        textColor: '#E2E8F0',
        borderRadius: 8,
        fontSize: 12,
        fontWeight: 'medium',
        textAlign: 'left',
        checked: true,
        ...overrides,
      };
    case 'avatar-row':
      return {
        ...base,
        name: 'User Profile Row',
        width: 228,
        height: 48,
        text: 'Elena Rostova',
        subtext: 'Product Designer',
        fillColor: '#161A26',
        strokeColor: '#2A3042',
        textColor: '#F1F3F9',
        borderRadius: 10,
        fontSize: 12,
        fontWeight: 'semibold',
        textAlign: 'left',
        ...overrides,
      };
    case 'chart':
      return {
        ...base,
        name: 'Chart Widget',
        width: 280,
        height: 150,
        text: 'Weekly Active Users',
        subtext: '+24.8% vs last sprint',
        fillColor: '#151926',
        strokeColor: '#2D344A',
        textColor: '#E2E8F0',
        borderRadius: 12,
        fontSize: 13,
        fontWeight: 'semibold',
        textAlign: 'left',
        ...overrides,
      };
    case 'connector':
      return {
        ...base,
        name: 'Flow Connector',
        width: 140,
        height: 40,
        x2: Math.round(x + 140),
        y2: Math.round(y),
        text: 'Navigate',
        fillColor: 'transparent',
        strokeColor: '#818CF8',
        textColor: '#C7D2FE',
        borderRadius: 0,
        fontSize: 11,
        fontWeight: 'medium',
        textAlign: 'center',
        arrowEnd: true,
        ...overrides,
      };
  }
}

export function createSlideElement(
  kind: SlideElementKind,
  x: number,
  y: number,
  zIndex: number,
  theme: SlideThemeId = 'midnight',
  overrides?: Partial<SlideElement>,
): SlideElement {
  const t = SLIDE_THEMES[theme];
  const base = {
    id: uid('sl-el'),
    kind,
    x: Math.round(x),
    y: Math.round(y),
    zIndex,
    opacity: 100,
    authorId: MOCK_CURRENT_USER.id,
  };

  switch (kind) {
    case 'heading':
      return {
        ...base,
        width: 560,
        height: 58,
        text: 'Slide Section Heading',
        fillColor: 'transparent',
        strokeColor: 'transparent',
        textColor: t.heading,
        borderRadius: 6,
        fontSize: 30,
        fontWeight: 'bold',
        textAlign: 'left',
        ...overrides,
      };
    case 'text':
      return {
        ...base,
        width: 440,
        height: 76,
        text: 'Add technical context, architectural decisions, or key takeaways for your team.',
        fillColor: 'transparent',
        strokeColor: 'transparent',
        textColor: t.body,
        borderRadius: 6,
        fontSize: 16,
        fontWeight: 'normal',
        textAlign: 'left',
        ...overrides,
      };
    case 'bullets':
      return {
        ...base,
        width: 430,
        height: 170,
        text: 'Key Engineering Highlights',
        subtext:
          '• 60 FPS hardware-accelerated spatial canvas\n• Offline-first storage with conflict-free sync\n• Unified design, architecture & slide workflow',
        fillColor: t.surface,
        strokeColor: t.border,
        textColor: t.heading,
        borderRadius: 10,
        fontSize: 14,
        fontWeight: 'medium',
        textAlign: 'left',
        ...overrides,
      };
    case 'shape':
      return {
        ...base,
        width: 240,
        height: 130,
        text: 'Container Card',
        fillColor: t.surface,
        strokeColor: t.accent,
        textColor: t.heading,
        borderRadius: 12,
        fontSize: 15,
        fontWeight: 'semibold',
        textAlign: 'center',
        ...overrides,
      };
    case 'badge':
      return {
        ...base,
        width: 152,
        height: 30,
        text: 'ARCHITECTURE',
        fillColor: '#6366F128',
        strokeColor: '#6366F180',
        textColor: '#A5B4FC',
        borderRadius: 999,
        fontSize: 11,
        fontWeight: 'bold',
        textAlign: 'center',
        ...overrides,
      };
    case 'image':
      return {
        ...base,
        width: 300,
        height: 185,
        text: 'Visual Asset Placeholder',
        subtext: 'Screenshot / Mockup',
        fillColor: t.surface,
        strokeColor: t.border,
        textColor: t.body,
        borderRadius: 10,
        fontSize: 13,
        fontWeight: 'medium',
        textAlign: 'center',
        ...overrides,
      };
    case 'metric':
      return {
        ...base,
        width: 210,
        height: 112,
        text: '60 FPS',
        subtext: 'Canvas Render Target',
        fillColor: t.surface,
        strokeColor: t.accent,
        textColor: t.heading,
        borderRadius: 12,
        fontSize: 28,
        fontWeight: 'bold',
        textAlign: 'left',
        ...overrides,
      };
    case 'connector':
      return {
        ...base,
        width: 140,
        height: 36,
        x2: Math.round(x + 140),
        y2: Math.round(y),
        text: 'Data Flow',
        fillColor: 'transparent',
        strokeColor: t.accent,
        textColor: t.heading,
        borderRadius: 0,
        fontSize: 11,
        fontWeight: 'medium',
        textAlign: 'center',
        arrowEnd: true,
        ...overrides,
      };
    case 'design-embed':
      return {
        ...base,
        width: 390,
        height: 248,
        text: overrides?.embedRef?.label ?? 'UI Design Screen',
        subtext: 'Linked from UI Design Studio',
        fillColor: t.surface,
        strokeColor: '#38BDF8',
        textColor: t.heading,
        borderRadius: 12,
        fontSize: 13,
        fontWeight: 'semibold',
        textAlign: 'left',
        ...overrides,
      };
    case 'arch-embed':
      return {
        ...base,
        width: 410,
        height: 248,
        text: overrides?.embedRef?.label ?? 'Core API & Event Mesh',
        subtext: 'Linked Architecture Diagram',
        fillColor: t.surface,
        strokeColor: '#818CF8',
        textColor: t.heading,
        borderRadius: 12,
        fontSize: 13,
        fontWeight: 'semibold',
        textAlign: 'left',
        ...overrides,
      };
  }
}

function buildSeedDesignElements(project: Project): DesignElement[] {
  const desktopX = 70;
  const desktopY = 70;
  const mobileX = 860;
  const mobileY = 70;

  const titlePrefix = project.name.split(' ')[0] || 'DevStudio';

  return [
    createDesignComponent('desktop-frame', desktopX, desktopY, 1, {
      id: 'frame-desktop-main',
      name: 'Desktop Overview',
      text: `${project.name} — Web Console`,
    }),
    createDesignComponent('navbar', desktopX + 20, desktopY + 34, 2, {
      text: titlePrefix,
      subtext: 'Overview   Workflows   Team   Settings',
    }),
    createDesignComponent('text', desktopX + 24, desktopY + 98, 3, {
      width: 340,
      height: 36,
      text: `${project.name} Dashboard`,
      fontSize: 20,
    }),
    createDesignComponent('badge', desktopX + 575, desktopY + 102, 4, {
      text: 'Live Sync • v2.4',
    }),
    createDesignComponent('card', desktopX + 24, desktopY + 148, 5, {
      width: 324,
      height: 142,
      text: 'Primary Action Flow',
      subtext:
        'Configure user onboarding, permissions, and instant status updates.',
    }),
    createDesignComponent('chart', desktopX + 366, desktopY + 148, 6, {
      width: 330,
      height: 142,
      text: 'Throughput & Engagement',
      subtext: '+32.4% completion rate',
    }),
    createDesignComponent('input', desktopX + 24, desktopY + 308, 7, {
      width: 240,
      height: 58,
      text: 'Workspace Invite Email',
      subtext: 'engineer@team.dev',
    }),
    createDesignComponent('toggle', desktopX + 280, desktopY + 324, 8, {
      width: 210,
      text: 'Offline Auto-Save',
      checked: true,
    }),
    createDesignComponent('button', desktopX + 516, desktopY + 322, 9, {
      width: 176,
      height: 40,
      text: 'Deploy Changes',
    }),
    createDesignComponent('avatar-row', desktopX + 24, desktopY + 388, 10, {
      width: 280,
      text: 'Aarav Mehta',
      subtext: 'Owner • Reviewing wireframe',
    }),

    // Mobile Frame next to Desktop Frame
    createDesignComponent('mobile-frame', mobileX, mobileY, 11, {
      id: 'frame-mobile-main',
      name: 'Mobile Companion',
      text: `${titlePrefix} Mobile — 375×812`,
    }),
    createDesignComponent('badge', mobileX + 24, mobileY + 46, 12, {
      width: 118,
      text: 'MOBILE FLOW',
      fillColor: '#6366F125',
      strokeColor: '#6366F170',
      textColor: '#A5B4FC',
    }),
    createDesignComponent('text', mobileX + 24, mobileY + 86, 13, {
      width: 262,
      height: 38,
      text: 'Quick Verification',
      fontSize: 19,
    }),
    createDesignComponent('image', mobileX + 24, mobileY + 134, 14, {
      width: 262,
      height: 120,
      text: 'Onboarding Graphic',
      subtext: 'Illustration / Hero',
    }),
    createDesignComponent('input', mobileX + 24, mobileY + 272, 15, {
      width: 262,
      height: 58,
      text: 'Access Code',
      subtext: 'DS-8492-PRO',
    }),
    createDesignComponent('toggle', mobileX + 24, mobileY + 346, 16, {
      width: 262,
      text: 'Remember this device',
      checked: true,
    }),
    createDesignComponent('button', mobileX + 24, mobileY + 404, 17, {
      width: 262,
      height: 42,
      text: 'Confirm & Continue',
    }),
    createDesignComponent('button', mobileX + 24, mobileY + 458, 18, {
      width: 262,
      height: 38,
      text: 'Back to Overview',
      fillColor: 'transparent',
      strokeColor: '#363C52',
      textColor: '#CBD5E1',
      variant: 'outline',
    }),

    // Connector from Desktop to Mobile
    createDesignComponent('connector', 790, 290, 19, {
      x2: 860,
      y2: 290,
      width: 70,
      height: 24,
      text: 'Handoff',
    }),
  ];
}

function buildSeedSlides(project: Project): PresentationSlide[] {
  const theme: SlideThemeId = 'midnight';
  const slide1: PresentationSlide = {
    id: uid('slide'),
    title: 'Title & Vision',
    theme,
    notes:
      'Introduce project goals, target users, and how DevStudio unifies planning, architecture, UI design, and presentation.',
    elements: [
      createSlideElement('badge', 64, 62, 1, theme, {
        text: 'PROJECT DECK',
      }),
      createSlideElement('heading', 64, 112, 2, theme, {
        width: 780,
        height: 76,
        text: project.name,
        fontSize: 40,
      }),
      createSlideElement('text', 64, 198, 3, theme, {
        width: 680,
        height: 70,
        text: project.description,
        fontSize: 18,
      }),
      createSlideElement('metric', 64, 326, 4, theme, {
        width: 240,
        height: 120,
        text: '60 FPS',
        subtext: 'Interactive Canvas Engine',
      }),
      createSlideElement('metric', 328, 326, 5, theme, {
        width: 240,
        height: 120,
        text: 'Offline-First',
        subtext: 'Local Save & Conflict-Free Sync',
        fontSize: 24,
        strokeColor: '#10B981',
      }),
      createSlideElement('metric', 592, 326, 6, theme, {
        width: 240,
        height: 120,
        text: `${project.collaborators.length} Members`,
        subtext: 'Active Project Team',
        fontSize: 24,
        strokeColor: '#38BDF8',
      }),
    ],
  };

  const slide2: PresentationSlide = {
    id: uid('slide'),
    title: 'System Architecture',
    theme,
    notes:
      'Walk through the backend topology embedded directly from the workspace architecture presets.',
    elements: [
      createSlideElement('badge', 64, 44, 1, theme, {
        text: 'BACKEND ARCHITECTURE',
      }),
      createSlideElement('heading', 64, 86, 2, theme, {
        width: 820,
        height: 52,
        text: 'Scalable Service & Sync Topology',
        fontSize: 28,
      }),
      createSlideElement('arch-embed', 64, 162, 3, theme, {
        width: 470,
        height: 296,
        text: ARCHITECTURE_PRESETS[0].title,
        subtext: ARCHITECTURE_PRESETS[0].subtitle,
        embedRef: {
          source: 'architecture',
          presetId: ARCHITECTURE_PRESETS[0].id,
          label: ARCHITECTURE_PRESETS[0].title,
        },
      }),
      createSlideElement('bullets', 562, 162, 4, theme, {
        width: 334,
        height: 296,
        text: 'Architectural Guarantees',
        subtext:
          '• Stateless API Gateway with JWT auth\n• Low-latency Redis session caching\n• ACID persistence for core mutations\n• Conflict-free delta sync on reconnect',
        fontSize: 14,
      }),
    ],
  };

  const slide3: PresentationSlide = {
    id: uid('slide'),
    title: 'Frontend UI Wireframes',
    theme,
    notes:
      'Showcase live desktop and mobile wireframes created inside the DevStudio UI Design studio.',
    elements: [
      createSlideElement('badge', 64, 44, 1, theme, {
        text: 'UI DESIGN STUDIO',
        fillColor: '#0EA5E925',
        strokeColor: '#38BDF880',
        textColor: '#7DD3FC',
      }),
      createSlideElement('heading', 64, 86, 2, theme, {
        width: 820,
        height: 52,
        text: 'Desktop & Mobile Experience',
        fontSize: 28,
      }),
      createSlideElement('design-embed', 64, 160, 3, theme, {
        width: 440,
        height: 298,
        text: `${project.name} — Web Console`,
        subtext: 'Linked Desktop Wireframe',
        embedRef: {
          source: 'design',
          frameId: 'frame-desktop-main',
          label: `${project.name} — Web Console`,
        },
      }),
      createSlideElement('design-embed', 528, 160, 4, theme, {
        width: 368,
        height: 298,
        text: `${project.name.split(' ')[0] || 'App'} Mobile`,
        subtext: 'Linked Mobile Wireframe',
        embedRef: {
          source: 'design',
          frameId: 'frame-mobile-main',
          label: `${project.name.split(' ')[0] || 'App'} Mobile`,
        },
      }),
    ],
  };

  const slide4: PresentationSlide = {
    id: uid('slide'),
    title: 'Delivery & Next Steps',
    theme: 'indigo-slate',
    notes:
      'Summarize milestone readiness, offline resilience testing, and sprint sign-off items.',
    elements: [
      createSlideElement('badge', 64, 52, 1, 'indigo-slate', {
        text: 'ROADMAP & ROLLOUT',
      }),
      createSlideElement('heading', 64, 96, 2, 'indigo-slate', {
        width: 780,
        height: 54,
        text: 'Implementation & Validation Plan',
        fontSize: 30,
      }),
      createSlideElement('bullets', 64, 174, 3, 'indigo-slate', {
        width: 510,
        height: 274,
        text: 'Sprint Deliverables',
        subtext:
          '• Finalize responsive component tokens across web & mobile\n• Stress-test 60 FPS canvas with 200+ concurrent objects\n• Validate offline message queue & local auto-save\n• Export stakeholder deck to PowerPoint (.pptx)',
      }),
      createSlideElement('shape', 602, 174, 4, 'indigo-slate', {
        width: 294,
        height: 128,
        text: 'Ready for Review',
        fontSize: 18,
      }),
      createSlideElement('metric', 602, 320, 5, 'indigo-slate', {
        width: 294,
        height: 128,
        text: '100% Local + Sync',
        subtext: 'Zero data loss during network drops',
        fontSize: 22,
      }),
    ],
  };

  return [slide1, slide2, slide3, slide4];
}

function buildSeedMessages(project: Project): ChatMessage[] {
  const c1 = project.collaborators[1] ?? MOCK_COLLABORATORS[1];
  const c2 = project.collaborators[2] ?? MOCK_COLLABORATORS[2];

  return [
    {
      id: uid('msg'),
      projectId: project.id,
      senderId: c1.id,
      senderName: c1.name,
      senderInitials: c1.initials,
      senderColor: c1.avatarColor,
      senderRole: c1.role,
      content: `Updated the ${project.name} mobile flow spacing and added the verification CTA.`,
      timestamp: '10:24 AM',
      syncStatus: 'synced',
    },
    {
      id: uid('msg'),
      projectId: project.id,
      senderId: c2.id,
      senderName: c2.name,
      senderInitials: c2.initials,
      senderColor: c2.avatarColor,
      senderRole: c2.role,
      content:
        'Embedded the API topology and desktop wireframe into slides 2 & 3 for tomorrow’s review.',
      timestamp: '10:31 AM',
      syncStatus: 'synced',
    },
  ];
}

export function loadStudioDocument(project: Project): ProjectStudioDocument {
  const key = `${STUDIO_DOC_PREFIX}${project.id}`;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as ProjectStudioDocument;
      if (
        parsed &&
        Array.isArray(parsed.designElements) &&
        Array.isArray(parsed.slides) &&
        Array.isArray(parsed.messages)
      ) {
        return parsed;
      }
    }
  } catch {
    // Fallback to seed data
  }

  const seeded: ProjectStudioDocument = {
    projectId: project.id,
    designElements: buildSeedDesignElements(project),
    slides: buildSeedSlides(project),
    messages: buildSeedMessages(project),
    updatedAt: new Date().toISOString(),
  };
  saveStudioDocument(seeded);
  return seeded;
}

export function saveStudioDocument(doc: ProjectStudioDocument): void {
  try {
    window.localStorage.setItem(
      `${STUDIO_DOC_PREFIX}${doc.projectId}`,
      JSON.stringify(doc),
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function createBlankSlide(
  index: number,
  theme: SlideThemeId = 'midnight',
): PresentationSlide {
  return {
    id: uid('slide'),
    title: `Slide ${index}`,
    theme,
    notes: '',
    elements: [
      createSlideElement('badge', 64, 56, 1, theme, {
        text: `SLIDE ${index}`,
      }),
      createSlideElement('heading', 64, 102, 2, theme, {
        width: 720,
        height: 58,
        text: 'New Slide Title',
        fontSize: 32,
      }),
      createSlideElement('text', 64, 174, 3, theme, {
        width: 640,
        height: 80,
        text: 'Double-click any element to edit text inline, or insert components and diagrams from the left toolbar.',
        fontSize: 16,
      }),
    ],
  };
}
