import { getInitialBoardForProject } from '../data/studioPresets';
import { MOCK_COLLABORATORS } from '../mocks/dashboardData';
import type { Project, ProjectTemplate } from '../types';
import type {
  CanvasConnector,
  CanvasNode,
  CanvasOperation,
  ChatMessage,
  ProjectWorkspaceState,
  RemoteCursor,
  StudioBoardData,
  StudioMode,
} from '../types/canvas';

const WORKSPACE_STORAGE_PREFIX = 'devstudio_workspace_v1_';

export function getDefaultStudioForTemplate(
  template: ProjectTemplate,
): StudioMode {
  return template === 'architecture' ? 'architecture' : 'brainstorming';
}

function getInitialMessages(
  projectId: string,
  projectName: string,
): ChatMessage[] {
  const now = Date.now();
  const fmt = (minsAgo: number) =>
    new Date(now - minsAgo * 60_000).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

  const elena = MOCK_COLLABORATORS[1];
  const marcus = MOCK_COLLABORATORS[2];

  return [
    {
      id: `msg-init-1-${projectId}`,
      projectId,
      studio: 'brainstorming',
      senderId: elena.id,
      senderName: elena.name,
      senderInitials: elena.initials,
      senderColor: elena.avatarColor,
      senderRole: elena.role,
      text: `Initialized the ${projectName} brainstorming board. Feel free to branch new mind-map nodes or drop sticky notes for open questions.`,
      timestamp: fmt(24),
      syncStatus: 'synced',
    },
    {
      id: `msg-init-2-${projectId}`,
      projectId,
      studio: 'architecture',
      senderId: marcus.id,
      senderName: marcus.name,
      senderInitials: marcus.initials,
      senderColor: marcus.avatarColor,
      senderRole: marcus.role,
      text: 'Added the primary API Gateway and data layer topology. Let’s verify cache TTL and async event contracts before locking the spec.',
      timestamp: fmt(9),
      syncStatus: 'synced',
    },
  ];
}

export function loadWorkspaceState(
  project: Project,
  initialStudioOverride?: StudioMode,
): ProjectWorkspaceState {
  const key = `${WORKSPACE_STORAGE_PREFIX}${project.id}`;
  const defaultStudio =
    initialStudioOverride ?? getDefaultStudioForTemplate(project.template);

  try {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as ProjectWorkspaceState;
      if (parsed && parsed.boards?.brainstorming && parsed.boards?.architecture) {
        return {
          ...parsed,
          activeStudio: initialStudioOverride ?? parsed.activeStudio ?? defaultStudio,
          pendingOps: Array.isArray(parsed.pendingOps) ? parsed.pendingOps : [],
          messages: Array.isArray(parsed.messages)
            ? parsed.messages
            : getInitialMessages(project.id, project.name),
          lamportClock:
            typeof parsed.lamportClock === 'number' ? parsed.lamportClock : 10,
        };
      }
    }
  } catch {
    // Fall through to clean initial state
  }

  const fresh: ProjectWorkspaceState = {
    projectId: project.id,
    activeStudio: defaultStudio,
    boards: {
      brainstorming: getInitialBoardForProject(
        project.id,
        'brainstorming',
        project.name,
      ),
      architecture: getInitialBoardForProject(
        project.id,
        'architecture',
        project.name,
      ),
    },
    messages: getInitialMessages(project.id, project.name),
    pendingOps: [],
    lamportClock: 10,
  };

  saveWorkspaceState(fresh);
  return fresh;
}

export function saveWorkspaceState(state: ProjectWorkspaceState): void {
  const key = `${WORKSPACE_STORAGE_PREFIX}${state.projectId}`;
  try {
    window.localStorage.setItem(key, JSON.stringify(state));
  } catch {
    // Ignore quota errors in restricted environments
  }
}

function lwwWins(
  incomingLamport: number,
  incomingAuthor: string,
  existingLamport: number,
  existingAuthor: string,
): boolean {
  if (incomingLamport !== existingLamport) {
    return incomingLamport > existingLamport;
  }
  return incomingAuthor >= existingAuthor;
}

/**
 * Applies a local or remote CanvasOperation onto a StudioBoardData immutably
 * using deterministic Lamport-clock Last-Write-Wins (LWW) per-object resolution.
 */
export function applyOperationToBoard(
  board: StudioBoardData,
  op: CanvasOperation,
  isRemoteMerge = false,
): StudioBoardData {
  let nodes = [...board.nodes];
  let connectors = [...board.connectors];

  for (const change of op.nodeChanges) {
    const idx = nodes.findIndex((n) => n.id === change.id);
    const existing = idx >= 0 ? nodes[idx] : null;

    if (isRemoteMerge && existing) {
      const incomingLamport = change.after?.lamport ?? op.lamport;
      const incomingAuthor = change.after?.updatedBy ?? op.authorId;
      if (
        !lwwWins(
          incomingLamport,
          incomingAuthor,
          existing.lamport,
          existing.updatedBy,
        )
      ) {
        continue;
      }
    }

    if (change.after === null) {
      if (idx >= 0) {
        nodes.splice(idx, 1);
      }
    } else if (idx >= 0) {
      nodes[idx] = change.after;
    } else {
      nodes.push(change.after);
    }
  }

  const nodeIdSet = new Set(nodes.map((n) => n.id));

  for (const change of op.connectorChanges) {
    const idx = connectors.findIndex((c) => c.id === change.id);
    const existing = idx >= 0 ? connectors[idx] : null;

    if (isRemoteMerge && existing) {
      const incomingLamport = change.after?.lamport ?? op.lamport;
      const incomingAuthor = change.after?.updatedBy ?? op.authorId;
      if (
        !lwwWins(
          incomingLamport,
          incomingAuthor,
          existing.lamport,
          existing.updatedBy,
        )
      ) {
        continue;
      }
    }

    if (change.after === null) {
      if (idx >= 0) {
        connectors.splice(idx, 1);
      }
    } else if (
      nodeIdSet.has(change.after.sourceId) &&
      nodeIdSet.has(change.after.targetId)
    ) {
      if (idx >= 0) {
        connectors[idx] = change.after;
      } else {
        connectors.push(change.after);
      }
    }
  }

  // Ensure no dangling connectors remain
  connectors = connectors.filter(
    (c) => nodeIdSet.has(c.sourceId) && nodeIdSet.has(c.targetId),
  );

  return {
    ...board,
    nodes,
    connectors,
    updatedAt: Math.max(board.updatedAt, op.timestamp),
  };
}

/**
 * Builds a compensating inverse operation for Personal Undo/Redo.
 * Updates lamport & timestamps on restored entities so peers accept the undo cleanly.
 */
export function buildInvertedOperation(
  op: CanvasOperation,
  nextLamport: number,
  authorId: string,
  authorName: string,
  currentBoard: StudioBoardData,
  labelPrefix: string,
): CanvasOperation {
  const now = Date.now();
  const nodeMap = new Map<string, CanvasNode>(
    currentBoard.nodes.map((n) => [n.id, n]),
  );
  const connMap = new Map<string, CanvasConnector>(
    currentBoard.connectors.map((c) => [c.id, c]),
  );

  return {
    opId: `op-${crypto.randomUUID().slice(0, 8)}`,
    authorId,
    authorName,
    lamport: nextLamport,
    timestamp: now,
    studio: op.studio,
    description: `${labelPrefix}: ${op.description}`,
    nodeChanges: op.nodeChanges.map((ch) => ({
      id: ch.id,
      before: nodeMap.get(ch.id) ?? null,
      after: ch.before
        ? {
            ...ch.before,
            lamport: nextLamport,
            updatedAt: now,
            updatedBy: authorId,
          }
        : null,
    })),
    connectorChanges: op.connectorChanges.map((ch) => ({
      id: ch.id,
      before: connMap.get(ch.id) ?? null,
      after: ch.before
        ? {
            ...ch.before,
            lamport: nextLamport,
            updatedAt: now,
            updatedBy: authorId,
          }
        : null,
    })),
  };
}

export type SyncBroadcastPacket =
  | {
      type: 'op';
      senderTabId: string;
      op: CanvasOperation;
    }
  | {
      type: 'cursor';
      senderTabId: string;
      cursor: RemoteCursor;
    }
  | {
      type: 'chat';
      senderTabId: string;
      message: ChatMessage;
    };

export function openWorkspaceBroadcastChannel(
  projectId: string,
  onPacket: (packet: SyncBroadcastPacket) => void,
): {
  post: (packet: SyncBroadcastPacket) => void;
  close: () => void;
} {
  if (typeof BroadcastChannel === 'undefined') {
    return {
      post: () => {},
      close: () => {},
    };
  }

  const channel = new BroadcastChannel(`devstudio_sync_v1_${projectId}`);
  channel.onmessage = (event: MessageEvent<SyncBroadcastPacket>) => {
    if (event.data && typeof event.data === 'object') {
      onPacket(event.data);
    }
  };

  return {
    post: (packet: SyncBroadcastPacket) => {
      try {
        channel.postMessage(packet);
      } catch {
        // Ignore closed channel
      }
    },
    close: () => {
      channel.close();
    },
  };
}
