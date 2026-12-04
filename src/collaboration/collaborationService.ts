import { WebsocketProvider } from 'y-websocket';
import type * as Y from 'yjs';
import { AwarenessManager } from './awareness';
import {
  addConnector,
  deleteConnector,
  getConnectors,
  updateConnector,
} from './connectorOperations';
import {
  createProjectDocument,
  getProjectRoomName,
  getSharedCollections,
} from './document';
import {
  addObject,
  deleteObject,
  deleteText,
  getObject,
  getObjects,
  insertText,
  moveObject,
  updateObject,
} from './objectOperations';
import { isLocalUserTransaction, LOCAL_USER_ORIGIN } from './transactions';
import type {
  CanvasConnector,
  CanvasObject,
  CollaborationInitConfig,
  CollaborationService,
  CollaboratorAwarenessState,
  ConnectionStatus,
  CreateCanvasObjectInput,
  CreateConnectorInput,
  CursorPoint,
  DocumentUpdateEvent,
  DragPreviewState,
  SharedCollections,
  UnsubscribeFn,
  UpdateCanvasObjectProperties,
  UpdateConnectorProperties,
} from './types';

const DEFAULT_WS_URL =
  ((import.meta as { env?: Record<string, string | undefined> }).env
    ?.VITE_WS_URL as string | undefined) || 'ws://localhost:1234';

export class YjsCollaborationService implements CollaborationService {
  private doc: Y.Doc | null = null;
  private collections: SharedCollections | null = null;
  private provider: WebsocketProvider | null = null;
  private awarenessManager: AwarenessManager | null = null;
  private connectionStatus: ConnectionStatus = 'disconnected';
  private synced = false;
  private hasEverConnected = false;

  private objectSubscribers = new Set<{
    boardId?: string;
    callback: (objects: CanvasObject[]) => void;
  }>();
  private connectorSubscribers = new Set<{
    boardId?: string;
    callback: (connectors: CanvasConnector[]) => void;
  }>();
  private statusSubscribers = new Set<(status: ConnectionStatus) => void>();
  private syncSubscribers = new Set<(synced: boolean) => void>();
  private collaboratorSubscribers = new Set<
    (collaborators: CollaboratorAwarenessState[]) => void
  >();
  private updateSubscribers = new Set<(event: DocumentUpdateEvent) => void>();

  private cleanupFns: Array<() => void> = [];

  initializeCollaboration(config: CollaborationInitConfig): void {
    this.destroy();

    const { doc, collections } = createProjectDocument();
    this.doc = doc;
    this.collections = collections;
    this.synced = false;
    this.hasEverConnected = false;
    this.setConnectionStatus('disconnected');

    const wsUrl = config.wsUrl || DEFAULT_WS_URL;
    const roomName = getProjectRoomName(config.projectId);

    const params: Record<string, string> = {
      ...(config.auth?.params ?? {}),
      userId: config.userId,
    };
    if (config.auth?.token) {
      params.token = config.auth.token;
    }

    const provider = new WebsocketProvider(wsUrl, roomName, doc, {
      connect: false,
      params,
    });
    this.provider = provider;

    this.awarenessManager = new AwarenessManager(provider.awareness, {
      userId: config.userId,
      username: config.username,
      activeBoardId: config.activeBoardId ?? null,
    });

    // Observe object mutations (including nested Y.Map and Y.Text edits)
    const handleObjectsChange = () => {
      this.notifyObjectSubscribers();
    };
    collections.objects.observeDeep(handleObjectsChange);
    this.cleanupFns.push(() =>
      collections.objects.unobserveDeep(handleObjectsChange),
    );

    // Observe connector mutations
    const handleConnectorsChange = () => {
      this.notifyConnectorSubscribers();
    };
    collections.connectors.observeDeep(handleConnectorsChange);
    this.cleanupFns.push(() =>
      collections.connectors.unobserveDeep(handleConnectorsChange),
    );

    // Observe raw Y.Doc updates for Task 8 performance instrumentation
    const handleDocUpdate = (update: Uint8Array, origin: unknown) => {
      const event: DocumentUpdateEvent = {
        origin,
        isLocal: isLocalUserTransaction(origin),
        timestamp: Date.now(),
        byteLength: update.byteLength,
      };
      this.updateSubscribers.forEach((cb) => cb(event));
    };
    doc.on('update', handleDocUpdate);
    this.cleanupFns.push(() => doc.off('update', handleDocUpdate));

    // Observe WebSocket connection lifecycle
    const handleStatus = ({ status }: { status: string }) => {
      if (status === 'connected') {
        this.hasEverConnected = true;
        this.setConnectionStatus('connected');
      } else if (status === 'connecting') {
        this.setConnectionStatus(
          this.hasEverConnected ? 'reconnecting' : 'connecting',
        );
      } else {
        this.setConnectionStatus('disconnected');
      }
    };
    provider.on('status', handleStatus);
    this.cleanupFns.push(() => provider.off('status', handleStatus));

    // Observe initial synchronization
    const handleSync = (isSynced: boolean) => {
      this.synced = isSynced;
      this.syncSubscribers.forEach((cb) => cb(isSynced));
    };
    provider.on('sync', handleSync);
    this.cleanupFns.push(() => provider.off('sync', handleSync));

    // Observe collaborator awareness changes
    const handleAwarenessChange = () => {
      this.notifyCollaboratorSubscribers();
    };
    provider.awareness.on('change', handleAwarenessChange);
    this.cleanupFns.push(() =>
      provider.awareness.off('change', handleAwarenessChange),
    );

    // Emit initial snapshots to existing subscribers
    this.notifyObjectSubscribers();
    this.notifyConnectorSubscribers();
    this.notifyCollaboratorSubscribers();
  }

  connect(): void {
    if (!this.provider) return;
    this.setConnectionStatus(
      this.hasEverConnected ? 'reconnecting' : 'connecting',
    );
    this.provider.connect();
  }

  disconnect(): void {
    if (!this.provider) return;
    this.provider.disconnect();
    this.synced = false;
    this.syncSubscribers.forEach((cb) => cb(false));
    this.setConnectionStatus('disconnected');
  }

  destroy(): void {
    this.cleanupFns.forEach((fn) => fn());
    this.cleanupFns = [];

    if (this.provider) {
      this.provider.disconnect();
      this.provider.destroy();
      this.provider = null;
    }

    if (this.doc) {
      this.doc.destroy();
      this.doc = null;
    }

    this.collections = null;
    this.awarenessManager = null;
    this.synced = false;
    this.hasEverConnected = false;
    this.setConnectionStatus('disconnected');
  }

  getConnectionStatus(): ConnectionStatus {
    return this.connectionStatus;
  }

  isSynced(): boolean {
    return this.synced;
  }

  getDocument(): Y.Doc | null {
    return this.doc;
  }

  getSharedCollections(): SharedCollections | null {
    if (!this.doc) return null;
    return this.collections ?? getSharedCollections(this.doc);
  }

  // --- Canvas Object Operations ---

  addObject(object: CreateCanvasObjectInput): CanvasObject {
    const doc = this.requireDoc();
    return addObject(doc, object, LOCAL_USER_ORIGIN);
  }

  getObject(objectId: string): CanvasObject | null {
    if (!this.doc) return null;
    return getObject(this.doc, objectId);
  }

  getObjects(boardId?: string): CanvasObject[] {
    if (!this.doc) return [];
    return getObjects(this.doc, boardId);
  }

  moveObject(
    objectId: string,
    deltaX: number,
    deltaY: number,
  ): CanvasObject | null {
    const doc = this.requireDoc();
    return moveObject(doc, objectId, deltaX, deltaY, LOCAL_USER_ORIGIN);
  }

  updateObject(
    objectId: string,
    properties: UpdateCanvasObjectProperties,
  ): CanvasObject | null {
    const doc = this.requireDoc();
    return updateObject(doc, objectId, properties, LOCAL_USER_ORIGIN);
  }

  deleteObject(objectId: string): void {
    const doc = this.requireDoc();
    deleteObject(doc, objectId, LOCAL_USER_ORIGIN);
  }

  // --- Collaborative Text Operations ---

  insertText(objectId: string, index: number, text: string): void {
    const doc = this.requireDoc();
    insertText(doc, objectId, index, text, LOCAL_USER_ORIGIN);
  }

  deleteText(objectId: string, index: number, length: number): void {
    const doc = this.requireDoc();
    deleteText(doc, objectId, index, length, LOCAL_USER_ORIGIN);
  }

  // --- Connector Operations ---

  addConnector(connector: CreateConnectorInput): CanvasConnector {
    const doc = this.requireDoc();
    return addConnector(doc, connector, LOCAL_USER_ORIGIN);
  }

  updateConnector(
    connectorId: string,
    properties: UpdateConnectorProperties,
  ): CanvasConnector | null {
    const doc = this.requireDoc();
    return updateConnector(doc, connectorId, properties, LOCAL_USER_ORIGIN);
  }

  deleteConnector(connectorId: string): void {
    const doc = this.requireDoc();
    deleteConnector(doc, connectorId, LOCAL_USER_ORIGIN);
  }

  getConnectors(boardId?: string): CanvasConnector[] {
    if (!this.doc) return [];
    return getConnectors(this.doc, boardId);
  }

  // --- Awareness Operations ---

  updateCursorPosition(position: CursorPoint | null): void {
    this.awarenessManager?.updateCursorPosition(position);
  }

  updateSelectedObjects(objectIds: string[]): void {
    this.awarenessManager?.updateSelectedObjects(objectIds);
  }

  updateActiveBoard(boardId: string | null): void {
    this.awarenessManager?.updateActiveBoard(boardId);
  }

  updateDragPreview(preview: DragPreviewState | null): void {
    this.awarenessManager?.updateDragPreview(preview);
  }

  getCollaborators(): CollaboratorAwarenessState[] {
    return this.awarenessManager?.getCollaborators() ?? [];
  }

  // --- Subscriptions ---

  subscribeToObjects(
    callback: (objects: CanvasObject[]) => void,
    boardId?: string,
  ): UnsubscribeFn {
    const entry = { boardId, callback };
    this.objectSubscribers.add(entry);
    callback(this.getObjects(boardId));
    return () => {
      this.objectSubscribers.delete(entry);
    };
  }

  subscribeToConnectors(
    callback: (connectors: CanvasConnector[]) => void,
    boardId?: string,
  ): UnsubscribeFn {
    const entry = { boardId, callback };
    this.connectorSubscribers.add(entry);
    callback(this.getConnectors(boardId));
    return () => {
      this.connectorSubscribers.delete(entry);
    };
  }

  subscribeToConnectionStatus(
    callback: (status: ConnectionStatus) => void,
  ): UnsubscribeFn {
    this.statusSubscribers.add(callback);
    callback(this.connectionStatus);
    return () => {
      this.statusSubscribers.delete(callback);
    };
  }

  subscribeToSyncStatus(callback: (synced: boolean) => void): UnsubscribeFn {
    this.syncSubscribers.add(callback);
    callback(this.synced);
    return () => {
      this.syncSubscribers.delete(callback);
    };
  }

  subscribeToCollaborators(
    callback: (collaborators: CollaboratorAwarenessState[]) => void,
  ): UnsubscribeFn {
    this.collaboratorSubscribers.add(callback);
    callback(this.getCollaborators());
    return () => {
      this.collaboratorSubscribers.delete(callback);
    };
  }

  subscribeToUpdates(
    callback: (event: DocumentUpdateEvent) => void,
  ): UnsubscribeFn {
    this.updateSubscribers.add(callback);
    return () => {
      this.updateSubscribers.delete(callback);
    };
  }

  // --- Internal Helpers ---

  private requireDoc(): Y.Doc {
    if (!this.doc) {
      throw new Error(
        'Collaboration session is not initialized. Call initializeCollaboration() first.',
      );
    }
    return this.doc;
  }

  private setConnectionStatus(status: ConnectionStatus): void {
    if (this.connectionStatus === status) return;
    this.connectionStatus = status;
    this.statusSubscribers.forEach((cb) => cb(status));
  }

  private notifyObjectSubscribers(): void {
    this.objectSubscribers.forEach(({ boardId, callback }) => {
      callback(this.getObjects(boardId));
    });
  }

  private notifyConnectorSubscribers(): void {
    this.connectorSubscribers.forEach(({ boardId, callback }) => {
      callback(this.getConnectors(boardId));
    });
  }

  private notifyCollaboratorSubscribers(): void {
    const collaborators = this.getCollaborators();
    this.collaboratorSubscribers.forEach((cb) => cb(collaborators));
  }
}

export function createCollaborationService(): CollaborationService {
  return new YjsCollaborationService();
}

export const collaborationService = createCollaborationService();
