import type { Awareness } from 'y-protocols/awareness';
import type {
  CollaboratorAwarenessState,
  CursorPoint,
  DragPreviewState,
} from './types';

const CURSOR_PALETTE = [
  '#6366F1',
  '#EC4899',
  '#10B981',
  '#F59E0B',
  '#0EA5E9',
  '#8B5CF6',
  '#F43F5E',
  '#14B8A6',
];

export function pickCursorColor(userId: string): string {
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = (hash * 31 + userId.charCodeAt(i)) | 0;
  }
  const index = Math.abs(hash) % CURSOR_PALETTE.length;
  return CURSOR_PALETTE[index];
}

export class AwarenessManager {
  private awareness: Awareness;
  private lastCursorEmit = 0;
  private lastDragEmit = 0;
  private readonly throttleMs = 50;

  constructor(
    awareness: Awareness,
    initialUser: {
      userId: string;
      username: string;
      activeBoardId?: string | null;
    },
  ) {
    this.awareness = awareness;
    this.awareness.setLocalState({
      userId: initialUser.userId,
      username: initialUser.username,
      cursorColor: pickCursorColor(initialUser.userId),
      cursorPosition: null,
      activeBoardId: initialUser.activeBoardId ?? null,
      selectedObjectIds: [],
      dragPreview: null,
    });
  }

  updateCursorPosition(position: CursorPoint | null): void {
    const now = Date.now();
    if (position !== null && now - this.lastCursorEmit < this.throttleMs) {
      return;
    }
    this.lastCursorEmit = now;
    this.awareness.setLocalStateField('cursorPosition', position);
  }

  updateSelectedObjects(objectIds: string[]): void {
    this.awareness.setLocalStateField('selectedObjectIds', objectIds);
  }

  updateActiveBoard(boardId: string | null): void {
    this.awareness.setLocalStateField('activeBoardId', boardId);
  }

  updateDragPreview(preview: DragPreviewState | null): void {
    const now = Date.now();
    if (preview !== null && now - this.lastDragEmit < this.throttleMs) {
      return;
    }
    this.lastDragEmit = now;
    this.awareness.setLocalStateField('dragPreview', preview);
  }

  getCollaborators(): CollaboratorAwarenessState[] {
    const states = this.awareness.getStates();
    const list: CollaboratorAwarenessState[] = [];

    states.forEach((rawState, clientId) => {
      if (!rawState || typeof rawState !== 'object') return;
      const state = rawState as Record<string, unknown>;
      if (!state.userId) return;

      list.push({
        clientId,
        userId: String(state.userId),
        username: String(state.username ?? 'Anonymous'),
        cursorColor: String(state.cursorColor ?? '#6366F1'),
        cursorPosition:
          (state.cursorPosition as CursorPoint | null | undefined) ?? null,
        activeBoardId:
          (state.activeBoardId as string | null | undefined) ?? null,
        selectedObjectIds: Array.isArray(state.selectedObjectIds)
          ? (state.selectedObjectIds as string[])
          : [],
        dragPreview:
          (state.dragPreview as DragPreviewState | null | undefined) ?? null,
      });
    });

    return list;
  }
}
