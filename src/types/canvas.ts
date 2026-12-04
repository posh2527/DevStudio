export type StudioMode = 'brainstorming' | 'architecture';

export type CanvasTool = 'select' | 'pan' | 'connector';

export type ColorToken =
  | 'indigo'
  | 'sky'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'violet'
  | 'slate';

export type BrainstormNodeKind =
  | 'sticky'
  | 'mindmap-root'
  | 'mindmap-node'
  | 'flow-process'
  | 'flow-decision'
  | 'flow-terminal'
  | 'requirement'
  | 'frame'
  | 'text';

export type ArchComponentKind =
  | 'client'
  | 'gateway'
  | 'load-balancer'
  | 'service'
  | 'worker'
  | 'serverless'
  | 'sql-db'
  | 'nosql-db'
  | 'cache'
  | 'queue'
  | 'storage'
  | 'auth'
  | 'firewall'
  | 'cdn'
  | 'external-api'
  | 'vpc-zone';

export type CanvasNodeKind = BrainstormNodeKind | ArchComponentKind;

export type PortSide = 'top' | 'right' | 'bottom' | 'left';

export type ConnectorRouting = 'curved' | 'orthogonal' | 'straight';

export type ConnectorLineStyle = 'solid' | 'dashed' | 'dotted';

export type ConnectorDirection = 'forward' | 'both' | 'none';

export type RequirementPriority = 'P0' | 'P1' | 'P2';

export type RequirementStatus = 'idea' | 'planned' | 'in-progress' | 'done';

export interface CanvasNode {
  id: string;
  studio: StudioMode;
  kind: CanvasNodeKind;
  x: number;
  y: number;
  width: number;
  height: number;
  title: string;
  body: string;
  color: ColorToken;
  zIndex: number;
  locked?: boolean;
  priority?: RequirementPriority;
  status?: RequirementStatus;
  tag?: string;
  parentId?: string;
  techStack?: string;
  endpoint?: string;
  replicas?: string;
  tier?: string;
  createdBy: string;
  updatedBy: string;
  updatedAt: number;
  lamport: number;
}

export interface CanvasConnector {
  id: string;
  studio: StudioMode;
  sourceId: string;
  targetId: string;
  sourcePort: PortSide;
  targetPort: PortSide;
  label: string;
  routing: ConnectorRouting;
  lineStyle: ConnectorLineStyle;
  direction: ConnectorDirection;
  color: ColorToken;
  createdBy: string;
  updatedBy: string;
  updatedAt: number;
  lamport: number;
}

export interface CanvasViewport {
  panX: number;
  panY: number;
  zoom: number;
}

export interface StudioBoardData {
  nodes: CanvasNode[];
  connectors: CanvasConnector[];
  viewport: CanvasViewport;
  updatedAt: number;
}

export interface CanvasOperation {
  opId: string;
  authorId: string;
  authorName: string;
  lamport: number;
  timestamp: number;
  studio: StudioMode;
  description: string;
  nodeChanges: Array<{
    id: string;
    before: CanvasNode | null;
    after: CanvasNode | null;
  }>;
  connectorChanges: Array<{
    id: string;
    before: CanvasConnector | null;
    after: CanvasConnector | null;
  }>;
}

export interface ChatMessage {
  id: string;
  projectId: string;
  studio: StudioMode;
  senderId: string;
  senderName: string;
  senderInitials: string;
  senderColor: string;
  senderRole: string;
  text: string;
  timestamp: string;
  linkedNodeId?: string;
  linkedNodeTitle?: string;
  syncStatus: 'synced' | 'queued';
}

export interface RemoteCursor {
  userId: string;
  name: string;
  initials: string;
  color: string;
  x: number;
  y: number;
  studio: StudioMode;
  lastActive: number;
  activityLabel?: string;
}

export interface ProjectWorkspaceState {
  projectId: string;
  activeStudio: StudioMode;
  boards: Record<StudioMode, StudioBoardData>;
  messages: ChatMessage[];
  pendingOps: CanvasOperation[];
  lamportClock: number;
}

export type SyncStatus = 'synced' | 'syncing' | 'offline';
