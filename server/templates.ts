export type TemplateType =
  | 'blank'
  | 'brainstorming'
  | 'architecture'
  | 'ui-wireframe'
  | 'presentation';

export function buildStarterBoardConfiguration(
  templateType: string,
  projectName: string,
) {
  switch (templateType) {
    case 'brainstorming':
      return {
        elements: [
          {
            id: 'sec-brainstorm',
            type: 'section',
            x: 40,
            y: 40,
            width: 540,
            height: 290,
            text: `${projectName} — Ideation Cluster`,
            color: 'lavender',
          },
          {
            id: 'note-goal',
            type: 'sticky',
            x: 70,
            y: 105,
            width: 210,
            height: 130,
            text: 'Core Problem: Define user pain points and key outcomes.',
            color: 'amber',
          },
          {
            id: 'note-ideas',
            type: 'sticky',
            x: 320,
            y: 105,
            width: 220,
            height: 130,
            text: 'Solution Ideas: Double-click any sticky note to edit or add more.',
            color: 'mint',
          },
        ],
        connectors: [
          { id: 'conn-bs-1', fromId: 'note-goal', toId: 'note-ideas', label: 'Inspires' },
        ],
        viewport: { x: 0, y: 0, zoom: 1 },
      };

    case 'architecture':
      return {
        elements: [
          {
            id: 'sec-arch',
            type: 'section',
            x: 40,
            y: 40,
            width: 640,
            height: 270,
            text: `${projectName} — System Topology`,
            color: 'blue',
          },
          {
            id: 'arch-gw',
            type: 'shape',
            x: 70,
            y: 115,
            width: 160,
            height: 82,
            text: 'API Gateway',
            color: 'blue',
            shapeKind: 'rounded',
          },
          {
            id: 'arch-svc',
            type: 'shape',
            x: 280,
            y: 115,
            width: 170,
            height: 82,
            text: 'Core Service',
            color: 'lavender',
            shapeKind: 'rounded',
          },
          {
            id: 'arch-db',
            type: 'shape',
            x: 500,
            y: 115,
            width: 150,
            height: 82,
            text: 'SQLite / Store',
            color: 'mint',
            shapeKind: 'pill',
          },
        ],
        connectors: [
          { id: 'conn-arch-1', fromId: 'arch-gw', toId: 'arch-svc', label: 'REST / WS' },
          { id: 'conn-arch-2', fromId: 'arch-svc', toId: 'arch-db', label: 'Prisma' },
        ],
        viewport: { x: 0, y: 0, zoom: 1 },
      };

    case 'ui-wireframe':
      return {
        elements: [
          {
            id: 'wf-desktop',
            type: 'layout',
            x: 50,
            y: 50,
            width: 360,
            height: 240,
            text: 'Desktop App Shell',
            color: 'blue',
          },
          {
            id: 'wf-nav',
            type: 'shape',
            x: 75,
            y: 110,
            width: 90,
            height: 150,
            text: 'Sidebar Nav',
            color: 'lavender',
            shapeKind: 'rectangle',
          },
          {
            id: 'wf-main',
            type: 'shape',
            x: 185,
            y: 110,
            width: 195,
            height: 150,
            text: 'Primary Workspace View',
            color: 'white',
            shapeKind: 'rectangle',
          },
          {
            id: 'wf-mobile',
            type: 'layout',
            x: 450,
            y: 50,
            width: 180,
            height: 240,
            text: 'Mobile Flow',
            color: 'mint',
          },
        ],
        connectors: [
          { id: 'conn-wf-1', fromId: 'wf-main', toId: 'wf-mobile', label: 'Responsive' },
        ],
        viewport: { x: 0, y: 0, zoom: 1 },
      };

    case 'blank':
    default:
      return {
        elements: [
          {
            id: 'blank-welcome',
            type: 'sticky',
            x: 80,
            y: 80,
            width: 240,
            height: 120,
            text: `${projectName} — start adding sticky notes, shapes, and connectors.`,
            color: 'lavender',
          },
        ],
        connectors: [],
        viewport: { x: 0, y: 0, zoom: 1 },
      };
  }
}
