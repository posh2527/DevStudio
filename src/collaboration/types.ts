import type * as Y from 'yjs';
import type {
  CanvasConnector,
  CanvasObject,
  CollaboratorAwarenessState,
  ConnectionStatus,
  CreateCanvasObjectInput,
  CreateConnectorInput,
  CursorPoint,
  DragPreviewState,
  UpdateCanvasObjectProperties,
  UpdateConnectorProperties,
} from '../../shared/types/canvas';

export type {
  CanvasConnector,
  CanvasObject,
  CanvasObjectType,
  CollaboratorAwarenessState,
  ConnectionStatus,
  CreateCanvasObjectInput,
  CreateConnectorInput,
  CursorPoint,
  DragPreviewState,
  UpdateCanvasObjectProperties,
  UpdateConnectorProperties,
} from '../../shared/types/canvas';

export interface CollaborationAuthConfig {
  token?: string;
  params?: Record<string, string>;
}

export interface CollaborationInitConfig {
  projectId: string;
  userId: string;
  username: string;
  wsUrl?: string;
  auth?: CollaborationAuthConfig;
  activeBoardId?: string | null;
}

export interface SharedCollections {
  objects: Y.Map<Y.Map<unknown>>;
  connectors: Y.Map<Y.Map<unknown>>;
  boards: Y.Map<Y.Map<unknown>>;
}

export interface DocumentUpdateEvent {
  origin: unknown;
  isLocal: boolean;
  timestamp: number;
  byteLength: number;
}

export type UnsubscribeFn = () => void;

export interface CollaborationService {
  initializeCollaboration(config: CollaborationInitConfig): void;
  connect(): void;
  disconnect(): void;
  destroy(): void;
  getConnectionStatus(): ConnectionStatus;
  isSynced(): boolean;
  getDocument(): Y.Doc | null;
  getSharedCollections(): SharedCollections | null;

  // Canvas object operations
  addObject(object: CreateCanvasObjectInput): CanvasObject;
  getObject(objectId: string): CanvasObject | null;
  getObjects(boardId?: string): CanvasObject[];
  moveObject(objectId: string, deltaX: number, deltaY: number): CanvasObject | null;
  updateObject(
    objectId: string,
    properties: UpdateCanvasObjectProperties,
  ): CanvasObject | null;
  deleteObject(objectId: string): void;

  // Collaborative text operations
  insertText(objectId: string, index: number, text: string): void;
  deleteText(objectId: string, index: number, length: number): void;

  // Connector operations
  addConnector(connector: CreateConnectorInput): CanvasConnector;
  updateConnector(
    connectorId: string,
    properties: UpdateConnectorProperties,
  ): CanvasConnector | null;
  deleteConnector(connectorId: string): void;
  getConnectors(boardId?: string): CanvasConnector[];

  // Awareness operations
  updateCursorPosition(position: CursorPoint | null): void;
  updateSelectedObjects(objectIds: string[]): void;
  updateActiveBoard(boardId: string | null): void;
  updateDragPreview(preview: DragPreviewState | null): void;
  getCollaborators(): CollaboratorAwarenessState[];

  // Subscriptions
  subscribeToObjects(
    callback: (objects: CanvasObject[]) => void,
    boardId?: string,
  ): UnsubscribeFn;
  subscribeToConnectors(
    callback: (connectors: CanvasConnector[]) => void,
    boardId?: string,
  ): UnsubscribeFn;
  subscribeToConnectionStatus(
    callback: (status: ConnectionStatus) => void,
  ): UnsubscribeFn;
  subscribeToSyncStatus(
    callback: (synced: boolean) => void,
  ): UnsubscribeFn;
  subscribeToCollaborators(
    callback: (collaborators: CollaboratorAwarenessState[]) => void,
  ): UnsubscribeFn;
  subscribeToUpdates(
    callback: (event: DocumentUpdateEvent) => void,
  ): UnsubscribeFn;
}
