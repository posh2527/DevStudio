import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildArchitectureStarter,
  buildBrainstormStarter,
  getCatalogDefaults,
} from '../data/studioPresets';
import { MOCK_COLLABORATORS, MOCK_CURRENT_USER } from '../mocks/dashboardData';
import type { Project } from '../types';
import type {
  CanvasConnector,
  CanvasNode,
  CanvasNodeKind,
  CanvasOperation,
  CanvasTool,
  CanvasViewport,
  ChatMessage,
  PortSide,
  ProjectWorkspaceState,
  RemoteCursor,
  StudioBoardData,
  StudioMode,
  SyncStatus,
} from '../types/canvas';
import {
  applyOperationToBoard,
  buildInvertedOperation,
  loadWorkspaceState,
  openWorkspaceBroadcastChannel,
  saveWorkspaceState,
  type SyncBroadcastPacket,
} from '../services/workspaceStorage';
import { useOnlineStatus } from './useOnlineStatus';

const TAB_ID = `tab-${crypto.randomUUID().slice(0, 8)}`;

export interface CommitNodeSpec {
  id: string;
  patch?: Partial<CanvasNode>;
}

export function useCanvasWorkspace(
  project: Project,
  initialStudioOverride?: StudioMode,
) {
  const browserOnline = useOnlineStatus();
  const [simulatedOffline, setSimulatedOffline] = useState(false);
  const isOnline = browserOnline && !simulatedOffline;

  const [workspace, setWorkspace] = useState<ProjectWorkspaceState>(() =>
    loadWorkspaceState(project, initialStudioOverride),
  );
  const [activeTool, setActiveTool] = useState<CanvasTool>('select');
  const [selectedNodeIds, setSelectedNodeIds] = useState<string[]>([]);
  const [selectedConnectorId, setSelectedConnectorId] = useState<string | null>(
    null,
  );
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncLatencyMs, setSyncLatencyMs] = useState<number>(16);

  // Personal undo / redo stacks per studio (isolated to current user's ops)
  const [undoStacks, setUndoStacks] = useState<
    Record<StudioMode, CanvasOperation[]>
  >({
    brainstorming: [],
    architecture: [],
  });
  const [redoStacks, setRedoStacks] = useState<
    Record<StudioMode, CanvasOperation[]>
  >({
    brainstorming: [],
    architecture: [],
  });

  // Live collaborator cursors & simulation toggle
  const [simulatingTeam, setSimulatingTeam] = useState(false);
  const [remoteCursors, setRemoteCursors] = useState<RemoteCursor[]>([]);
  const [opLogCount, setOpLogCount] = useState(0);

  // Live FPS telemetry
  const [fps, setFps] = useState<number>(60);
  const [frameTimeMs, setFrameTimeMs] = useState<number>(16.6);
  const [fpsHistory, setFpsHistory] = useState<number[]>([60, 60, 60, 60, 60]);

  const channelRef = useRef<ReturnType<
    typeof openWorkspaceBroadcastChannel
  > | null>(null);
  const workspaceRef = useRef<ProjectWorkspaceState>(workspace);
  const isOnlineRef = useRef(isOnline);

  useEffect(() => {
    workspaceRef.current = workspace;
    isOnlineRef.current = isOnline;
  });

  const syncStatus: SyncStatus = !isOnline
    ? 'offline'
    : isSyncing
      ? 'syncing'
      : 'synced';

  // Persist workspace to localStorage whenever it changes
  useEffect(() => {
    saveWorkspaceState(workspace);
  }, [workspace]);

  // Real-time FPS measurement loop via requestAnimationFrame
  useEffect(() => {
    let rafId = 0;
    let frameCount = 0;
    let lastSampleTime = performance.now();

    const tick = (now: number) => {
      frameCount += 1;
      const elapsed = now - lastSampleTime;
      if (elapsed >= 500) {
        const currentFps = Math.min(
          120,
          Math.max(1, Math.round((frameCount * 1000) / elapsed)),
        );
        const avgFrameMs = Number((elapsed / frameCount).toFixed(1));
        setFps(currentFps);
        setFrameTimeMs(avgFrameMs);
        setFpsHistory((prev) => [...prev.slice(-23), currentFps]);
        frameCount = 0;
        lastSampleTime = now;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  // BroadcastChannel multi-tab synchronization
  useEffect(() => {
    const channel = openWorkspaceBroadcastChannel(
      project.id,
      (packet: SyncBroadcastPacket) => {
        if (packet.senderTabId === TAB_ID) return;
        if (!isOnlineRef.current) return;

        if (packet.type === 'op') {
          setOpLogCount((c) => c + 1);
          setWorkspace((prev) => {
            const targetBoard = prev.boards[packet.op.studio];
            const mergedBoard = applyOperationToBoard(
              targetBoard,
              packet.op,
              true,
            );
            return {
              ...prev,
              lamportClock: Math.max(prev.lamportClock, packet.op.lamport) + 1,
              boards: {
                ...prev.boards,
                [packet.op.studio]: mergedBoard,
              },
            };
          });
        } else if (packet.type === 'cursor') {
          setRemoteCursors((prev) => {
            const filtered = prev.filter(
              (c) => c.userId !== packet.cursor.userId,
            );
            return [...filtered, packet.cursor];
          });
        } else if (packet.type === 'chat') {
          setWorkspace((prev) => {
            if (prev.messages.some((m) => m.id === packet.message.id)) {
              return prev;
            }
            return {
              ...prev,
              messages: [...prev.messages, packet.message],
            };
          });
        }
      },
    );

    channelRef.current = channel;
    return () => {
      channel.close();
      channelRef.current = null;
    };
  }, [project.id]);

  // Flush offline queue & chat messages upon reconnecting
  useEffect(() => {
    if (!isOnline) return;

    const flushTimer = window.setTimeout(() => {
      let flushedAny = false;
      setWorkspace((prev) => {
        const hasPendingOps = prev.pendingOps.length > 0;
        const hasQueuedMsgs = prev.messages.some(
          (m) => m.syncStatus === 'queued',
        );
        if (!hasPendingOps && !hasQueuedMsgs) {
          return prev;
        }

        flushedAny = true;
        for (const op of prev.pendingOps) {
          channelRef.current?.post({
            type: 'op',
            senderTabId: TAB_ID,
            op,
          });
        }
        for (const msg of prev.messages) {
          if (msg.syncStatus === 'queued') {
            channelRef.current?.post({
              type: 'chat',
              senderTabId: TAB_ID,
              message: { ...msg, syncStatus: 'synced' },
            });
          }
        }

        return {
          ...prev,
          pendingOps: [],
          messages: prev.messages.map((m) =>
            m.syncStatus === 'queued' ? { ...m, syncStatus: 'synced' } : m,
          ),
        };
      });

      if (flushedAny) {
        setIsSyncing(true);
        window.setTimeout(() => {
          setIsSyncing(false);
          setSyncLatencyMs(Math.floor(12 + Math.random() * 14));
        }, 420);
      }
    }, 0);

    return () => window.clearTimeout(flushTimer);
  }, [isOnline]);

  // Prune stale remote cursors
  useEffect(() => {
    const timer = window.setInterval(() => {
      const cutoff = Date.now() - 8000;
      setRemoteCursors((prev) => prev.filter((c) => c.lastActive > cutoff));
    }, 2500);
    return () => window.clearInterval(timer);
  }, []);

  // Optional live team simulation (cursors + non-destructive concurrent collaborator contribution)
  useEffect(() => {
    if (!simulatingTeam || !isOnline) {
      return;
    }

    const elena = MOCK_COLLABORATORS[1];
    const marcus = MOCK_COLLABORATORS[2];
    let step = 0;

    const cursorTimer = window.setInterval(() => {
      step += 1;
      const currentStudio = workspaceRef.current?.activeStudio ?? 'brainstorming';
      const now = Date.now();
      setRemoteCursors([
        {
          userId: elena.id,
          name: elena.name,
          initials: elena.initials,
          color: elena.avatarColor,
          x: 340 + Math.cos(step * 0.35) * 180,
          y: 230 + Math.sin(step * 0.28) * 110,
          studio: currentStudio,
          lastActive: now,
          activityLabel:
            currentStudio === 'architecture'
              ? 'Inspecting latency'
              : 'Reviewing ideas',
        },
        {
          userId: marcus.id,
          name: marcus.name,
          initials: marcus.initials,
          color: marcus.avatarColor,
          x: 680 + Math.sin(step * 0.3) * 150,
          y: 260 + Math.cos(step * 0.4) * 120,
          studio: currentStudio,
          lastActive: now,
          activityLabel:
            currentStudio === 'architecture'
              ? 'Checking DB schema'
              : 'Mapping flows',
        },
      ]);
    }, 180);

    // Every 14 seconds add a helpful collaborator note if under 40 nodes
    const collabEditTimer = window.setInterval(() => {
      const ws = workspaceRef.current;
      if (!ws || !isOnlineRef.current) return;
      const studio = ws.activeStudio;
      const board = ws.boards[studio];
      if (board.nodes.length > 45) return;

      const nextLamport = ws.lamportClock + 1;
      const now = Date.now();
      const collaborator = step % 2 === 0 ? elena : marcus;
      const newNodeId = `collab-node-${now.toString(36)}`;

      const createdNode: CanvasNode =
        studio === 'architecture'
          ? {
              id: newNodeId,
              studio,
              kind: 'worker',
              x: 420 + Math.round(Math.random() * 260),
              y: 410 + Math.round(Math.random() * 90),
              width: 205,
              height: 110,
              title: `${collaborator.initials} Telemetry Worker`,
              body: 'Added live by collaborator',
              color: 'violet',
              zIndex: 12,
              techStack: 'Rust Worker',
              endpoint: 'topic://metrics',
              tier: 'Compute',
              createdBy: collaborator.id,
              updatedBy: collaborator.id,
              updatedAt: now,
              lamport: nextLamport,
            }
          : {
              id: newNodeId,
              studio,
              kind: 'sticky',
              x: 240 + Math.round(Math.random() * 380),
              y: 390 + Math.round(Math.random() * 90),
              width: 210,
              height: 132,
              title: `Note from ${collaborator.name.split(' ')[0]}`,
              body: 'Concurrent collaborator input — try Ctrl+Z to verify your Personal Undo preserves this!',
              color: collaborator.id === elena.id ? 'violet' : 'sky',
              zIndex: 12,
              tag: 'Live Peer',
              createdBy: collaborator.id,
              updatedBy: collaborator.id,
              updatedAt: now,
              lamport: nextLamport,
            };

      const op: CanvasOperation = {
        opId: `op-${crypto.randomUUID().slice(0, 8)}`,
        authorId: collaborator.id,
        authorName: collaborator.name,
        lamport: nextLamport,
        timestamp: now,
        studio,
        description: `Collaborator added ${createdNode.title}`,
        nodeChanges: [{ id: newNodeId, before: null, after: createdNode }],
        connectorChanges: [],
      };

      setOpLogCount((c) => c + 1);
      setWorkspace((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          lamportClock: nextLamport,
          boards: {
            ...prev.boards,
            [studio]: applyOperationToBoard(prev.boards[studio], op, true),
          },
        };
      });
    }, 14000);

    return () => {
      window.clearInterval(cursorTimer);
      window.clearInterval(collabEditTimer);
    };
  }, [simulatingTeam, isOnline]);

  const activeStudio: StudioMode = workspace.activeStudio;

  const activeBoard: StudioBoardData = useMemo(() => {
    return workspace.boards[activeStudio];
  }, [workspace, activeStudio]);

  const commitOperation = useCallback(
    (
      buildOp: (
        board: StudioBoardData,
        nextLamport: number,
      ) => Omit<
        CanvasOperation,
        'opId' | 'authorId' | 'authorName' | 'lamport' | 'timestamp' | 'studio'
      > | null,
      recordUndo = true,
    ) => {
      const ws = workspaceRef.current;
      if (!ws) return;
      const studio = ws.activeStudio;
      const board = ws.boards[studio];
      const nextLamport = ws.lamportClock + 1;
      const partial = buildOp(board, nextLamport);
      if (!partial) return;

      const op: CanvasOperation = {
        opId: `op-${crypto.randomUUID().slice(0, 8)}`,
        authorId: MOCK_CURRENT_USER.id,
        authorName: MOCK_CURRENT_USER.name,
        lamport: nextLamport,
        timestamp: Date.now(),
        studio,
        ...partial,
      };

      setOpLogCount((c) => c + 1);

      if (recordUndo) {
        setUndoStacks((prev) => ({
          ...prev,
          [studio]: [...prev[studio].slice(-59), op],
        }));
        setRedoStacks((prev) => ({
          ...prev,
          [studio]: [],
        }));
      }

      if (isOnlineRef.current) {
        setIsSyncing(true);
        channelRef.current?.post({
          type: 'op',
          senderTabId: TAB_ID,
          op,
        });
        window.setTimeout(() => {
          setIsSyncing(false);
          setSyncLatencyMs(Math.floor(11 + Math.random() * 14));
        }, 140);
      }

      setWorkspace((prev) => {
        const nextBoard = applyOperationToBoard(prev.boards[studio], op, false);
        return {
          ...prev,
          lamportClock: nextLamport,
          pendingOps: isOnlineRef.current
            ? prev.pendingOps
            : [...prev.pendingOps, op],
          boards: {
            ...prev.boards,
            [studio]: nextBoard,
          },
        };
      });
    },
    [],
  );

  const setActiveStudio = useCallback((studio: StudioMode) => {
    setSelectedNodeIds([]);
    setSelectedConnectorId(null);
    setActiveTool('select');
    setWorkspace((prev) => ({ ...prev, activeStudio: studio }));
  }, []);

  const snapValue = useCallback(
    (val: number) => (snapToGrid ? Math.round(val / 16) * 16 : Math.round(val)),
    [snapToGrid],
  );

  const addNode = useCallback(
    (
      kind: CanvasNodeKind,
      x: number,
      y: number,
      overrides?: Partial<CanvasNode>,
    ): string | null => {
      const ws = workspaceRef.current;
      if (!ws) return null;
      const defaults = getCatalogDefaults(kind);
      const id = `node-${crypto.randomUUID().slice(0, 8)}`;

      commitOperation((board, nextLamport) => {
        const maxZ = board.nodes.reduce((m, n) => Math.max(m, n.zIndex), 10);
        const isContainer = kind === 'frame' || kind === 'vpc-zone';
        const now = Date.now();
        const node: CanvasNode = {
          id,
          studio: ws.activeStudio,
          kind,
          x: snapValue(x),
          y: snapValue(y),
          width: defaults.defaultWidth,
          height: defaults.defaultHeight,
          title: defaults.defaultTitle,
          body: defaults.defaultBody,
          color: defaults.defaultColor,
          zIndex: isContainer ? 1 : maxZ + 1,
          ...('defaultTechStack' in defaults
            ? {
                techStack: defaults.defaultTechStack,
                endpoint: defaults.defaultEndpoint,
                tier: defaults.defaultTier,
              }
            : {}),
          ...(kind === 'requirement'
            ? { priority: 'P1' as const, status: 'planned' as const }
            : {}),
          createdBy: MOCK_CURRENT_USER.id,
          updatedBy: MOCK_CURRENT_USER.id,
          updatedAt: now,
          lamport: nextLamport,
          ...overrides,
        };

        return {
          description: `Add ${node.title}`,
          nodeChanges: [{ id: node.id, before: null, after: node }],
          connectorChanges: [],
        };
      });

      setSelectedNodeIds([id]);
      setSelectedConnectorId(null);
      setActiveTool('select');
      return id;
    },
    [commitOperation, snapValue],
  );

  const addMindMapBranch = useCallback(
    (parentId: string) => {
      const ws = workspaceRef.current;
      if (!ws) return;
      const board = ws.boards[ws.activeStudio];
      const parent = board.nodes.find((n) => n.id === parentId);
      if (!parent) return;

      const siblingCount = board.nodes.filter(
        (n) => n.parentId === parentId,
      ).length;
      const childId = `node-${crypto.randomUUID().slice(0, 8)}`;
      const edgeId = `edge-${crypto.randomUUID().slice(0, 8)}`;

      const offsetY = (siblingCount % 2 === 0 ? -1 : 1) * (Math.ceil((siblingCount + 1) / 2) * 96);
      const childX = snapValue(parent.x + parent.width + 96);
      const childY = snapValue(parent.y + offsetY);

      commitOperation((_, nextLamport) => {
        const now = Date.now();
        const child: CanvasNode = {
          id: childId,
          studio: ws.activeStudio,
          kind: 'mindmap-node',
          x: childX,
          y: childY,
          width: 185,
          height: 74,
          title: 'Branch Idea',
          body: 'Double-click to edit',
          color: parent.color === 'indigo' ? 'violet' : parent.color,
          zIndex: parent.zIndex + 1,
          parentId,
          createdBy: MOCK_CURRENT_USER.id,
          updatedBy: MOCK_CURRENT_USER.id,
          updatedAt: now,
          lamport: nextLamport,
        };

        const connector: CanvasConnector = {
          id: edgeId,
          studio: ws.activeStudio,
          sourceId: parent.id,
          targetId: childId,
          sourcePort: 'right',
          targetPort: 'left',
          label: '',
          routing: 'curved',
          lineStyle: 'solid',
          direction: 'forward',
          color: child.color,
          createdBy: MOCK_CURRENT_USER.id,
          updatedBy: MOCK_CURRENT_USER.id,
          updatedAt: now,
          lamport: nextLamport,
        };

        return {
          description: `Branch from ${parent.title}`,
          nodeChanges: [{ id: childId, before: null, after: child }],
          connectorChanges: [{ id: edgeId, before: null, after: connector }],
        };
      });

      setSelectedNodeIds([childId]);
      setSelectedConnectorId(null);
    },
    [commitOperation, snapValue],
  );

  /**
   * Fast transient node position/size update (no history/broadcast) for 60 FPS drag/resize.
   */
  const previewNodeTransforms = useCallback(
    (updates: Array<{ id: string; patch: Partial<CanvasNode> }>) => {
      if (updates.length === 0) return;
      const updateMap = new Map(updates.map((u) => [u.id, u.patch]));
      setWorkspace((prev) => {
        if (!prev) return prev;
        const studio = prev.activeStudio;
        const board = prev.boards[studio];
        return {
          ...prev,
          boards: {
            ...prev.boards,
            [studio]: {
              ...board,
              nodes: board.nodes.map((node) => {
                const patch = updateMap.get(node.id);
                return patch ? { ...node, ...patch } : node;
              }),
            },
          },
        };
      });
    },
    [],
  );

  /**
   * Commits a drag/resize gesture from initial snapshots into a single CRDT/Undo operation.
   */
  const commitNodeSnapshots = useCallback(
    (beforeSnapshots: CanvasNode[], description: string) => {
      const ws = workspaceRef.current;
      if (!ws || beforeSnapshots.length === 0) return;
      const board = ws.boards[ws.activeStudio];
      const currentMap = new Map(board.nodes.map((n) => [n.id, n]));

      const changed = beforeSnapshots
        .map((before) => {
          const current = currentMap.get(before.id);
          if (!current) return null;
          if (
            before.x === current.x &&
            before.y === current.y &&
            before.width === current.width &&
            before.height === current.height
          ) {
            return null;
          }
          return { before, current };
        })
        .filter((x): x is { before: CanvasNode; current: CanvasNode } => Boolean(x));

      if (changed.length === 0) return;

      commitOperation((_, nextLamport) => {
        const now = Date.now();
        return {
          description,
          nodeChanges: changed.map(({ before, current }) => ({
            id: before.id,
            before,
            after: {
              ...current,
              updatedAt: now,
              updatedBy: MOCK_CURRENT_USER.id,
              lamport: nextLamport,
            },
          })),
          connectorChanges: [],
        };
      });
    },
    [commitOperation],
  );

  const updateNodeFields = useCallback(
    (nodeId: string, patch: Partial<CanvasNode>, description = 'Edit object') => {
      commitOperation((board, nextLamport) => {
        const existing = board.nodes.find((n) => n.id === nodeId);
        if (!existing) return null;
        const updated: CanvasNode = {
          ...existing,
          ...patch,
          updatedBy: MOCK_CURRENT_USER.id,
          updatedAt: Date.now(),
          lamport: nextLamport,
        };
        return {
          description,
          nodeChanges: [{ id: nodeId, before: existing, after: updated }],
          connectorChanges: [],
        };
      });
    },
    [commitOperation],
  );

  const addConnector = useCallback(
    (
      sourceId: string,
      targetId: string,
      sourcePort: PortSide,
      targetPort: PortSide,
    ) => {
      if (sourceId === targetId) return;
      const ws = workspaceRef.current;
      if (!ws) return;
      const id = `edge-${crypto.randomUUID().slice(0, 8)}`;

      commitOperation((board, nextLamport) => {
        const source = board.nodes.find((n) => n.id === sourceId);
        const now = Date.now();
        const connector: CanvasConnector = {
          id,
          studio: ws.activeStudio,
          sourceId,
          targetId,
          sourcePort,
          targetPort,
          label: ws.activeStudio === 'architecture' ? 'HTTPS' : '',
          routing: 'curved',
          lineStyle: 'solid',
          direction: 'forward',
          color: source?.color ?? 'indigo',
          createdBy: MOCK_CURRENT_USER.id,
          updatedBy: MOCK_CURRENT_USER.id,
          updatedAt: now,
          lamport: nextLamport,
        };
        return {
          description: 'Connect components',
          nodeChanges: [],
          connectorChanges: [{ id, before: null, after: connector }],
        };
      });

      setSelectedConnectorId(id);
      setSelectedNodeIds([]);
      setActiveTool('select');
    },
    [commitOperation],
  );

  const updateConnectorFields = useCallback(
    (connectorId: string, patch: Partial<CanvasConnector>) => {
      commitOperation((board, nextLamport) => {
        const existing = board.connectors.find((c) => c.id === connectorId);
        if (!existing) return null;
        const updated: CanvasConnector = {
          ...existing,
          ...patch,
          updatedBy: MOCK_CURRENT_USER.id,
          updatedAt: Date.now(),
          lamport: nextLamport,
        };
        return {
          description: 'Update connector',
          nodeChanges: [],
          connectorChanges: [{ id: connectorId, before: existing, after: updated }],
        };
      });
    },
    [commitOperation],
  );

  const deleteSelection = useCallback(() => {
    if (selectedNodeIds.length === 0 && !selectedConnectorId) return;

    commitOperation((board) => {
      const selectedSet = new Set(selectedNodeIds);
      const nodesToDelete = board.nodes.filter(
        (n) => selectedSet.has(n.id) && !n.locked,
      );
      const deletedNodeIds = new Set(nodesToDelete.map((n) => n.id));

      const connectorsToDelete = board.connectors.filter(
        (c) =>
          c.id === selectedConnectorId ||
          deletedNodeIds.has(c.sourceId) ||
          deletedNodeIds.has(c.targetId),
      );

      if (nodesToDelete.length === 0 && connectorsToDelete.length === 0) {
        return null;
      }

      return {
        description:
          nodesToDelete.length > 0
            ? `Delete ${nodesToDelete.length} item(s)`
            : 'Delete connector',
        nodeChanges: nodesToDelete.map((n) => ({
          id: n.id,
          before: n,
          after: null,
        })),
        connectorChanges: connectorsToDelete.map((c) => ({
          id: c.id,
          before: c,
          after: null,
        })),
      };
    });

    setSelectedNodeIds([]);
    setSelectedConnectorId(null);
  }, [commitOperation, selectedConnectorId, selectedNodeIds]);

  const duplicateSelection = useCallback(() => {
    if (selectedNodeIds.length === 0) return;
    const newIds: string[] = [];

    commitOperation((board, nextLamport) => {
      const selectedSet = new Set(selectedNodeIds);
      const targets = board.nodes.filter((n) => selectedSet.has(n.id));
      if (targets.length === 0) return null;

      let maxZ = board.nodes.reduce((m, n) => Math.max(m, n.zIndex), 10);
      const now = Date.now();
      const changes = targets.map((node) => {
        const newId = `node-${crypto.randomUUID().slice(0, 8)}`;
        newIds.push(newId);
        maxZ += 1;
        const copy: CanvasNode = {
          ...node,
          id: newId,
          x: node.x + 28,
          y: node.y + 28,
          zIndex: maxZ,
          locked: false,
          createdBy: MOCK_CURRENT_USER.id,
          updatedBy: MOCK_CURRENT_USER.id,
          updatedAt: now,
          lamport: nextLamport,
        };
        return { id: newId, before: null, after: copy };
      });

      return {
        description: `Duplicate ${changes.length} item(s)`,
        nodeChanges: changes,
        connectorChanges: [],
      };
    });

    if (newIds.length > 0) {
      setSelectedNodeIds(newIds);
      setSelectedConnectorId(null);
    }
  }, [commitOperation, selectedNodeIds]);

  const changeLayerOrder = useCallback(
    (nodeId: string, dir: 'front' | 'back') => {
      commitOperation((board, nextLamport) => {
        const target = board.nodes.find((n) => n.id === nodeId);
        if (!target) return null;
        const extremeZ =
          dir === 'front'
            ? board.nodes.reduce((m, n) => Math.max(m, n.zIndex), 10) + 1
            : Math.max(
                0,
                board.nodes.reduce((m, n) => Math.min(m, n.zIndex), 10) - 1,
              );
        return {
          description: dir === 'front' ? 'Bring to front' : 'Send to back',
          nodeChanges: [
            {
              id: target.id,
              before: target,
              after: {
                ...target,
                zIndex: extremeZ,
                lamport: nextLamport,
                updatedAt: Date.now(),
                updatedBy: MOCK_CURRENT_USER.id,
              },
            },
          ],
          connectorChanges: [],
        };
      });
    },
    [commitOperation],
  );

  const undo = useCallback(() => {
    const ws = workspaceRef.current;
    if (!ws) return;
    const studio = ws.activeStudio;
    const stack = undoStacks[studio];
    if (stack.length === 0) return;

    const opToUndo = stack[stack.length - 1];
    const nextLamport = ws.lamportClock + 1;
    const inverted = buildInvertedOperation(
      opToUndo,
      nextLamport,
      MOCK_CURRENT_USER.id,
      MOCK_CURRENT_USER.name,
      ws.boards[studio],
      'Undo',
    );

    setUndoStacks((prev) => ({
      ...prev,
      [studio]: prev[studio].slice(0, -1),
    }));
    setRedoStacks((prev) => ({
      ...prev,
      [studio]: [...prev[studio].slice(-59), opToUndo],
    }));

    if (isOnlineRef.current) {
      channelRef.current?.post({
        type: 'op',
        senderTabId: TAB_ID,
        op: inverted,
      });
    }

    setWorkspace((prev) => ({
      ...prev,
      lamportClock: nextLamport,
      pendingOps: isOnlineRef.current
        ? prev.pendingOps
        : [...prev.pendingOps, inverted],
      boards: {
        ...prev.boards,
        [studio]: applyOperationToBoard(prev.boards[studio], inverted, false),
      },
    }));
    setSelectedNodeIds([]);
    setSelectedConnectorId(null);
  }, [undoStacks]);

  const redo = useCallback(() => {
    const ws = workspaceRef.current;
    if (!ws) return;
    const studio = ws.activeStudio;
    const stack = redoStacks[studio];
    if (stack.length === 0) return;

    const opToRedo = stack[stack.length - 1];
    const nextLamport = ws.lamportClock + 1;
    const now = Date.now();
    const board = ws.boards[studio];
    const nodeMap = new Map(board.nodes.map((n) => [n.id, n]));
    const connMap = new Map(board.connectors.map((c) => [c.id, c]));

    const forwardOp: CanvasOperation = {
      ...opToRedo,
      opId: `op-${crypto.randomUUID().slice(0, 8)}`,
      lamport: nextLamport,
      timestamp: now,
      nodeChanges: opToRedo.nodeChanges.map((ch) => ({
        id: ch.id,
        before: nodeMap.get(ch.id) ?? null,
        after: ch.after
          ? {
              ...ch.after,
              lamport: nextLamport,
              updatedAt: now,
              updatedBy: MOCK_CURRENT_USER.id,
            }
          : null,
      })),
      connectorChanges: opToRedo.connectorChanges.map((ch) => ({
        id: ch.id,
        before: connMap.get(ch.id) ?? null,
        after: ch.after
          ? {
              ...ch.after,
              lamport: nextLamport,
              updatedAt: now,
              updatedBy: MOCK_CURRENT_USER.id,
            }
          : null,
      })),
    };

    setRedoStacks((prev) => ({
      ...prev,
      [studio]: prev[studio].slice(0, -1),
    }));
    setUndoStacks((prev) => ({
      ...prev,
      [studio]: [...prev[studio].slice(-59), forwardOp],
    }));

    if (isOnlineRef.current) {
      channelRef.current?.post({
        type: 'op',
        senderTabId: TAB_ID,
        op: forwardOp,
      });
    }

    setWorkspace((prev) => ({
      ...prev,
      lamportClock: nextLamport,
      pendingOps: isOnlineRef.current
        ? prev.pendingOps
        : [...prev.pendingOps, forwardOp],
      boards: {
        ...prev.boards,
        [studio]: applyOperationToBoard(prev.boards[studio], forwardOp, false),
      },
    }));
  }, [redoStacks]);

  const setViewport = useCallback(
    (updater: CanvasViewport | ((prev: CanvasViewport) => CanvasViewport)) => {
      setWorkspace((prev) => {
        const studio = prev.activeStudio;
        const board = prev.boards[studio];
        const nextViewport =
          typeof updater === 'function' ? updater(board.viewport) : updater;
        return {
          ...prev,
          boards: {
            ...prev.boards,
            [studio]: {
              ...board,
              viewport: nextViewport,
            },
          },
        };
      });
    },
    [],
  );

  const fitToScreen = useCallback(
    (canvasWidth: number, canvasHeight: number) => {
      const ws = workspaceRef.current;
      if (!ws) return;
      const nodes = ws.boards[ws.activeStudio].nodes;
      if (nodes.length === 0) {
        setViewport({ panX: 40, panY: 40, zoom: 1 });
        return;
      }

      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const n of nodes) {
        minX = Math.min(minX, n.x);
        minY = Math.min(minY, n.y);
        maxX = Math.max(maxX, n.x + n.width);
        maxY = Math.max(maxY, n.y + n.height);
      }

      const contentW = Math.max(200, maxX - minX);
      const contentH = Math.max(200, maxY - minY);
      const pad = 72;
      const zoomX = (canvasWidth - pad * 2) / contentW;
      const zoomY = (canvasHeight - pad * 2) / contentH;
      const zoom = Math.min(1.25, Math.max(0.25, Math.min(zoomX, zoomY)));

      const panX = (canvasWidth - contentW * zoom) / 2 - minX * zoom;
      const panY = (canvasHeight - contentH * zoom) / 2 - minY * zoom;
      setViewport({ panX, panY, zoom: Number(zoom.toFixed(2)) });
    },
    [setViewport],
  );

  const focusNode = useCallback(
    (nodeId: string, canvasWidth = 900, canvasHeight = 600) => {
      const ws = workspaceRef.current;
      if (!ws) return;
      const node = ws.boards[ws.activeStudio].nodes.find(
        (n) => n.id === nodeId,
      );
      if (!node) return;
      setSelectedNodeIds([node.id]);
      setSelectedConnectorId(null);
      const zoom = Math.max(0.85, ws.boards[ws.activeStudio].viewport.zoom);
      setViewport({
        zoom,
        panX: canvasWidth / 2 - (node.x + node.width / 2) * zoom,
        panY: canvasHeight / 2 - (node.y + node.height / 2) * zoom,
      });
    },
    [setViewport],
  );

  const loadStarterTemplate = useCallback(
    (
      templateKey:
        | 'mindmap'
        | 'sprint'
        | 'userflow'
        | 'ecommerce'
        | 'event-pipeline'
        | 'auth-stack'
        | 'blank-arch',
    ) => {
      const ws = workspaceRef.current;
      if (!ws || !project) return;

      const templateBoard =
        templateKey === 'mindmap' ||
        templateKey === 'sprint' ||
        templateKey === 'userflow'
          ? buildBrainstormStarter(templateKey, project.name)
          : buildArchitectureStarter(templateKey, project.name);

      commitOperation((board, nextLamport) => {
        const now = Date.now();
        return {
          description: `Load ${templateKey} template`,
          nodeChanges: [
            ...board.nodes.map((n) => ({ id: n.id, before: n, after: null })),
            ...templateBoard.nodes.map((n) => ({
              id: n.id,
              before: null,
              after: {
                ...n,
                id: `${n.id}-${now.toString(36).slice(-4)}`,
                lamport: nextLamport,
                updatedAt: now,
              },
            })),
          ].reduce<
            Array<{
              id: string;
              before: CanvasNode | null;
              after: CanvasNode | null;
            }>
          >((acc, item) => {
            acc.push(item);
            return acc;
          }, []),
          connectorChanges: [
            ...board.connectors.map((c) => ({
              id: c.id,
              before: c,
              after: null,
            })),
          ],
        };
      }, false);

      // Directly set clean template board with remapped IDs so connectors match cleanly
      const suffix = Date.now().toString(36).slice(-4);
      const idMap = new Map<string, string>();
      const freshNodes = templateBoard.nodes.map((n) => {
        const mapped = `${n.id}-${suffix}`;
        idMap.set(n.id, mapped);
        return { ...n, id: mapped };
      });
      const freshConnectors = templateBoard.connectors.map((c) => ({
        ...c,
        id: `${c.id}-${suffix}`,
        sourceId: idMap.get(c.sourceId) ?? c.sourceId,
        targetId: idMap.get(c.targetId) ?? c.targetId,
      }));

      setWorkspace((prev) => ({
        ...prev,
        boards: {
          ...prev.boards,
          [prev.activeStudio]: {
            nodes: freshNodes,
            connectors: freshConnectors,
            viewport: templateBoard.viewport,
            updatedAt: Date.now(),
          },
        },
      }));
      setSelectedNodeIds([]);
      setSelectedConnectorId(null);
    },
    [commitOperation, project],
  );

  const runStressTest = useCallback(() => {
    const ws = workspaceRef.current;
    if (!ws) return;
    const studio = ws.activeStudio;

    commitOperation((_, nextLamport) => {
      const now = Date.now();
      const changes: Array<{
        id: string;
        before: CanvasNode | null;
        after: CanvasNode | null;
      }> = [];

      const cols = 12;
      for (let i = 0; i < 120; i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const id = `stress-${now.toString(36)}-${i}`;
        const kind: CanvasNodeKind =
          studio === 'architecture'
            ? i % 4 === 0
              ? 'service'
              : i % 4 === 1
                ? 'cache'
                : i % 4 === 2
                  ? 'sql-db'
                  : 'queue'
            : i % 3 === 0
              ? 'sticky'
              : i % 3 === 1
                ? 'requirement'
                : 'flow-process';

        const defaults = getCatalogDefaults(kind);
        changes.push({
          id,
          before: null,
          after: {
            id,
            studio,
            kind,
            x: 80 + col * 240,
            y: 620 + row * 145,
            width: defaults.defaultWidth,
            height: defaults.defaultHeight,
            title: `${defaults.defaultTitle} #${i + 1}`,
            body: 'Stress test object for 60 FPS verification',
            color: (['indigo', 'sky', 'emerald', 'amber', 'violet'] as const)[
              i % 5
            ],
            zIndex: 10 + i,
            techStack: studio === 'architecture' ? 'Go / gRPC' : undefined,
            priority: kind === 'requirement' ? 'P1' : undefined,
            status: kind === 'requirement' ? 'planned' : undefined,
            createdBy: MOCK_CURRENT_USER.id,
            updatedBy: MOCK_CURRENT_USER.id,
            updatedAt: now,
            lamport: nextLamport,
          },
        });
      }

      return {
        description: 'Add 120 stress-test nodes',
        nodeChanges: changes,
        connectorChanges: [],
      };
    });
  }, [commitOperation]);

  const sendChatMessage = useCallback(
    (text: string, linkedNodeId?: string) => {
      const trimmed = text.trim();
      const ws = workspaceRef.current;
      if (!trimmed || !ws) return;

      const linkedNode = linkedNodeId
        ? ws.boards[ws.activeStudio].nodes.find((n) => n.id === linkedNodeId)
        : undefined;

      const msg: ChatMessage = {
        id: `msg-${crypto.randomUUID().slice(0, 8)}`,
        projectId: ws.projectId,
        studio: ws.activeStudio,
        senderId: MOCK_CURRENT_USER.id,
        senderName: MOCK_CURRENT_USER.name,
        senderInitials: MOCK_CURRENT_USER.initials,
        senderColor: MOCK_CURRENT_USER.avatarColor,
        senderRole: 'Owner',
        text: trimmed,
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        linkedNodeId: linkedNode?.id,
        linkedNodeTitle: linkedNode?.title,
        syncStatus: isOnlineRef.current ? 'synced' : 'queued',
      };

      if (isOnlineRef.current) {
        channelRef.current?.post({
          type: 'chat',
          senderTabId: TAB_ID,
          message: msg,
        });
      }

      setWorkspace((prev) => ({
        ...prev,
        messages: [...prev.messages, msg],
      }));
    },
    [],
  );

  const broadcastCursor = useCallback((x: number, y: number) => {
    const ws = workspaceRef.current;
    if (!ws || !isOnlineRef.current) return;
    channelRef.current?.post({
      type: 'cursor',
      senderTabId: TAB_ID,
      cursor: {
        userId: `${MOCK_CURRENT_USER.id}-${TAB_ID}`,
        name: `${MOCK_CURRENT_USER.name} (Tab)`,
        initials: MOCK_CURRENT_USER.initials,
        color: '#38BDF8',
        x,
        y,
        studio: ws.activeStudio,
        lastActive: Date.now(),
        activityLabel: 'Editing',
      },
    });
  }, []);

  const replaceBoardFromRemote = useCallback(
    (
      studio: StudioMode,
      nodes: CanvasNode[],
      connectors: CanvasConnector[],
    ) => {
      setWorkspace((prev) => ({
        ...prev,
        boards: {
          ...prev.boards,
          [studio]: {
            ...prev.boards[studio],
            nodes,
            connectors,
            updatedAt: Date.now(),
          },
        },
      }));
    },
    [],
  );

  const replaceMessagesFromRemote = useCallback((messages: ChatMessage[]) => {
    setWorkspace((prev) => ({
      ...prev,
      messages,
    }));
  }, []);

  return {
    workspace,
    activeStudio,
    setActiveStudio,
    activeBoard,
    activeTool,
    setActiveTool,
    selectedNodeIds,
    setSelectedNodeIds,
    selectedConnectorId,
    setSelectedConnectorId,
    snapToGrid,
    setSnapToGrid,
    isOnline,
    simulatedOffline,
    setSimulatedOffline,
    syncStatus,
    syncLatencyMs,
    pendingOpCount: workspace.pendingOps.length,
    canUndo: undoStacks[activeStudio].length > 0,
    canRedo: redoStacks[activeStudio].length > 0,
    undoCount: undoStacks[activeStudio].length,
    redoCount: redoStacks[activeStudio].length,
    undo,
    redo,
    simulatingTeam,
    setSimulatingTeam,
    remoteCursors: remoteCursors.filter(
      (c) =>
        c.studio === activeStudio &&
        (simulatingTeam || (c.userId !== 'col-02' && c.userId !== 'col-03')),
    ),
    fps,
    frameTimeMs,
    fpsHistory,
    opLogCount,
    addNode,
    addMindMapBranch,
    previewNodeTransforms,
    commitNodeSnapshots,
    updateNodeFields,
    addConnector,
    updateConnectorFields,
    deleteSelection,
    duplicateSelection,
    changeLayerOrder,
    setViewport,
    fitToScreen,
    focusNode,
    loadStarterTemplate,
    runStressTest,
    sendChatMessage,
    broadcastCursor,
    replaceBoardFromRemote,
    replaceMessagesFromRemote,
  };
}
