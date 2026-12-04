export type StudioMode = 'design' | 'presentations';

export type DesignComponentKind =
  | 'desktop-frame'
  | 'mobile-frame'
  | 'tablet-frame'
  | 'navbar'
  | 'button'
  | 'input'
  | 'card'
  | 'text'
  | 'image'
  | 'badge'
  | 'toggle'
  | 'avatar-row'
  | 'chart'
  | 'connector';

export interface DesignElement {
  id: string;
  kind: DesignComponentKind;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  text: string;
  subtext?: string;
  fillColor: string;
  strokeColor: string;
  textColor: string;
  borderRadius: number;
  fontSize: number;
  fontWeight: 'normal' | 'medium' | 'semibold' | 'bold';
  textAlign: 'left' | 'center' | 'right';
  opacity: number;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
  checked?: boolean;
  locked?: boolean;
  authorId?: string;
  // Connector endpoints (canvas coordinates)
  x2?: number;
  y2?: number;
  fromId?: string;
  toId?: string;
  arrowEnd?: boolean;
}

export type SlideThemeId =
  | 'midnight'
  | 'obsidian'
  | 'indigo-slate'
  | 'light-clean';

export type SlideElementKind =
  | 'heading'
  | 'text'
  | 'bullets'
  | 'shape'
  | 'badge'
  | 'image'
  | 'metric'
  | 'connector'
  | 'design-embed'
  | 'arch-embed';

export interface SlideEmbedRef {
  source: 'design' | 'architecture';
  frameId?: string;
  presetId?: string;
  label: string;
}

export interface SlideElement {
  id: string;
  kind: SlideElementKind;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  text: string;
  subtext?: string;
  fillColor: string;
  strokeColor: string;
  textColor: string;
  borderRadius: number;
  fontSize: number;
  fontWeight: 'normal' | 'medium' | 'semibold' | 'bold';
  textAlign: 'left' | 'center' | 'right';
  opacity: number;
  locked?: boolean;
  authorId?: string;
  embedRef?: SlideEmbedRef;
  // Connector endpoints
  x2?: number;
  y2?: number;
  arrowEnd?: boolean;
}

export interface PresentationSlide {
  id: string;
  title: string;
  theme: SlideThemeId;
  notes: string;
  elements: SlideElement[];
}

export interface ChatMessage {
  id: string;
  projectId: string;
  senderId: string;
  senderName: string;
  senderInitials: string;
  senderColor: string;
  senderRole: string;
  content: string;
  timestamp: string;
  syncStatus: 'synced' | 'pending';
}

export interface ProjectStudioDocument {
  projectId: string;
  designElements: DesignElement[];
  slides: PresentationSlide[];
  messages: ChatMessage[];
  updatedAt: string;
}

export interface ArchitecturePreset {
  id: string;
  title: string;
  subtitle: string;
  nodes: Array<{
    id: string;
    label: string;
    kind: 'gateway' | 'service' | 'database' | 'cache' | 'auth' | 'external';
    x: number;
    y: number;
  }>;
  edges: Array<{
    from: string;
    to: string;
    label?: string;
  }>;
}
