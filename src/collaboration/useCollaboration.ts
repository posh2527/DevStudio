import { useCallback, useEffect, useRef, useState } from 'react';
import type * as Y from 'yjs';
import { createCollaborationService } from './collaborationService';
import type {
  CanvasConnector,
  CanvasObject,
  CollaborationAuthConfig,
  CollaborationService,
  CollaboratorAwarenessState,
  ConnectionStatus,
  CreateCanvasObjectInput,
  CreateConnectorInput,
  CursorPoint,
  DragPreviewState,
  SharedCollections,
  UpdateCanvasObjectProperties,
  UpdateConnectorProperties,
} from './types';

export interface UseCollaborationOptions {
  projectId: string;
  userId: string;
  username: string;
  wsUrl?: string;
  boardId?: string;
  auth?: CollaborationAuthConfig;
  autoConnect?: boolean;
}

export interface UseCollaborationReturn {
  objects: CanvasObject[];
  connectors: CanvasConnector[];
  collaborators: CollaboratorAwarenessState[];
  connectionStatus: ConnectionStatus;
  isSynced: boolean;
  document: Y.Doc | null;
  sharedCollections: SharedCollections | null;

  connect: () => void;
  disconnect: () => void;

  addObject: (input: CreateCanvasObjectInput) => CanvasObject;
  moveObject: (
    objectId: string,
    deltaX: number,
    deltaY: number,
  ) => CanvasObject | null;
  updateObject: (
    objectId: string,
    properties: UpdateCanvasObjectProperties,
  ) => CanvasObject | null;
  deleteObject: (objectId: string) => void;

  insertText: (objectId: string, index: number, text: string) => void;
  deleteText: (objectId: string, index: number, length: number) => void;

  addConnector: (input: CreateConnectorInput) => CanvasConnector;
  updateConnector: (
    connectorId: string,
    properties: UpdateConnectorProperties,
  ) => CanvasConnector | null;
  deleteConnector: (connectorId: string) => void;

  updateCursorPosition: (position: CursorPoint | null) => void;
  updateSelectedObjects: (objectIds: string[]) => void;
  updateActiveBoard: (boardId: string | null) => void;
  updateDragPreview: (preview: DragPreviewState | null) => void;
}

export function useCollaboration(
  options: UseCollaborationOptions,
): UseCollaborationReturn {
  const {
    projectId,
    userId,
    username,
    wsUrl,
    boardId,
    auth,
    autoConnect = true,
  } = options;

  const [service] = useState<CollaborationService>(() =>
    createCollaborationService(),
  );
  const serviceRef = useRef<CollaborationService>(service);

  const [objects, setObjects] = useState<CanvasObject[]>([]);
  const [connectors, setConnectors] = useState<CanvasConnector[]>([]);
  const [collaborators, setCollaborators] = useState<
    CollaboratorAwarenessState[]
  >([]);
  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionStatus>('disconnected');
  const [isSynced, setIsSynced] = useState<boolean>(false);
  const [document, setDocument] = useState<Y.Doc | null>(null);
  const [sharedCollections, setSharedCollections] =
    useState<SharedCollections | null>(null);

  useEffect(() => {
    const service = serviceRef.current!;
    if (!projectId) {
      return;
    }

    service.initializeCollaboration({
      projectId,
      userId,
      username,
      wsUrl,
      auth,
      activeBoardId: boardId ?? null,
    });

    setDocument(service.getDocument());
    setSharedCollections(service.getSharedCollections());

    const unsubObjects = service.subscribeToObjects(setObjects, boardId);
    const unsubConnectors = service.subscribeToConnectors(
      setConnectors,
      boardId,
    );
    const unsubStatus = service.subscribeToConnectionStatus(setConnectionStatus);
    const unsubSync = service.subscribeToSyncStatus(setIsSynced);
    const unsubCollabs = service.subscribeToCollaborators(setCollaborators);

    if (autoConnect) {
      service.connect();
    }

    return () => {
      unsubObjects();
      unsubConnectors();
      unsubStatus();
      unsubSync();
      unsubCollabs();
      service.destroy();
    };
  }, [projectId, userId, username, wsUrl, boardId, auth, autoConnect]);

  const connect = useCallback(() => {
    serviceRef.current?.connect();
  }, []);

  const disconnect = useCallback(() => {
    serviceRef.current?.disconnect();
  }, []);

  const addObject = useCallback((input: CreateCanvasObjectInput) => {
    return serviceRef.current!.addObject(input);
  }, []);

  const moveObject = useCallback(
    (objectId: string, deltaX: number, deltaY: number) => {
      return serviceRef.current!.moveObject(objectId, deltaX, deltaY);
    },
    [],
  );

  const updateObject = useCallback(
    (objectId: string, properties: UpdateCanvasObjectProperties) => {
      return serviceRef.current!.updateObject(objectId, properties);
    },
    [],
  );

  const deleteObject = useCallback((objectId: string) => {
    serviceRef.current!.deleteObject(objectId);
  }, []);

  const insertText = useCallback(
    (objectId: string, index: number, text: string) => {
      serviceRef.current!.insertText(objectId, index, text);
    },
    [],
  );

  const deleteText = useCallback(
    (objectId: string, index: number, length: number) => {
      serviceRef.current!.deleteText(objectId, index, length);
    },
    [],
  );

  const addConnector = useCallback((input: CreateConnectorInput) => {
    return serviceRef.current!.addConnector(input);
  }, []);

  const updateConnector = useCallback(
    (connectorId: string, properties: UpdateConnectorProperties) => {
      return serviceRef.current!.updateConnector(connectorId, properties);
    },
    [],
  );

  const deleteConnector = useCallback((connectorId: string) => {
    serviceRef.current!.deleteConnector(connectorId);
  }, []);

  const updateCursorPosition = useCallback((position: CursorPoint | null) => {
    serviceRef.current?.updateCursorPosition(position);
  }, []);

  const updateSelectedObjects = useCallback((objectIds: string[]) => {
    serviceRef.current?.updateSelectedObjects(objectIds);
  }, []);

  const updateActiveBoard = useCallback((nextBoardId: string | null) => {
    serviceRef.current?.updateActiveBoard(nextBoardId);
  }, []);

  const updateDragPreview = useCallback((preview: DragPreviewState | null) => {
    serviceRef.current?.updateDragPreview(preview);
  }, []);

  return {
    objects,
    connectors,
    collaborators,
    connectionStatus,
    isSynced,
    document,
    sharedCollections,
    connect,
    disconnect,
    addObject,
    moveObject,
    updateObject,
    deleteObject,
    insertText,
    deleteText,
    addConnector,
    updateConnector,
    deleteConnector,
    updateCursorPosition,
    updateSelectedObjects,
    updateActiveBoard,
    updateDragPreview,
  };
}
