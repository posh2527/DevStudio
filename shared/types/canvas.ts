export type CanvasObjectType =
  | 'rectangle'
  | 'circle'
  | 'text'
  | 'sticky-note'
  | 'frame'
  | 'architecture-block'
  | 'ui-component';

export interface CanvasObject {
  id: string;
  boardId: string;
  type: CanvasObjectType;
  /** Resolved horizontal position in canvas world coordinates. */
  x: number;
  /** Resolved vertical position in canvas world coordinates. */
  y: number;
  /** Base horizontal position prior to additive movement deltas (used by Task 6). */
  baseX?: number;
  /** Base vertical position prior to additive movement deltas (used by Task 6). */
  baseY?: number;
  width: number;
  height: number;
  fill: string;
  stroke: string;
  rotation: number;
  text: string;
  createdBy: string;
}

export type CreateCanvasObjectInput = Omit<CanvasObject, 'id'> & {
  id?: string;
};

export type UpdateCanvasObjectProperties = Partial<
  Pick<
    CanvasObject,
    'boardId' | 'type' | 'x' | 'y' | 'width' | 'height' | 'fill' | 'stroke' | 'rotation'
  >
>;

export interface CanvasConnector {
  id: string;
  boardId: string;
  sourceId: string;
  targetId: string;
  stroke: string;
}

export type CreateConnectorInput = Omit<CanvasConnector, 'id'> & {
  id?: string;
};

export type UpdateConnectorProperties = Partial<
  Pick<CanvasConnector, 'boardId' | 'sourceId' | 'targetId' | 'stroke'>
>;

export interface CursorPoint {
  x: number;
  y: number;
}

export interface DragPreviewState {
  objectId: string;
  x: number;
  y: number;
}

export interface CollaboratorAwarenessState {
  clientId: number;
  userId: string;
  username: string;
  cursorColor: string;
  cursorPosition: CursorPoint | null;
  activeBoardId: string | null;
  selectedObjectIds: string[];
  dragPreview?: DragPreviewState | null;
}

export type ConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting';
