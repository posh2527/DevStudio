import * as Y from 'yjs';
import { LOCAL_USER_ORIGIN } from './transactions';
import type { SharedCollections } from './types';

export const DEFAULT_UNDO_HISTORY_BUDGET = 100;

export interface UndoStateSnapshot {
  canUndo: boolean;
  canRedo: boolean;
  undoCount: number;
  redoCount: number;
  historyResetCount: number;
}

/**
 * Wraps Y.UndoManager for selective personal undo/redo.
 * Tracks only `LOCAL_USER_ORIGIN` so remote collaborator edits and
 * IndexedDB hydration are excluded from the local user's undo stack.
 */
export class PersonalUndoController {
  private manager: Y.UndoManager;
  private readonly maxActions: number;
  private historyResetCount = 0;
  private listeners = new Set<(state: UndoStateSnapshot) => void>();
  private cleanupFns: Array<() => void> = [];

  constructor(
    collections: SharedCollections,
    maxActions = DEFAULT_UNDO_HISTORY_BUDGET,
  ) {
    this.maxActions = maxActions;
    this.manager = new Y.UndoManager(
      [collections.objects, collections.connectors],
      {
        trackedOrigins: new Set([LOCAL_USER_ORIGIN]),
        captureTimeout: 400,
      },
    );

    const notify = () => {
      // Enforce bounded history budget using supported clear() API when exceeded
      if (this.manager.undoStack.length > this.maxActions) {
        this.manager.clear(true, false);
        this.historyResetCount += 1;
      }
      const snapshot = this.getSnapshot();
      this.listeners.forEach((cb) => cb(snapshot));
    };

    this.manager.on('stack-item-added', notify);
    this.manager.on('stack-item-popped', notify);
    this.manager.on('stack-cleared', notify);

    this.cleanupFns.push(() => {
      this.manager.off('stack-item-added', notify);
      this.manager.off('stack-item-popped', notify);
      this.manager.off('stack-cleared', notify);
    });
  }

  undo(): boolean {
    if (!this.manager.canUndo()) return false;
    this.manager.undo();
    return true;
  }

  redo(): boolean {
    if (!this.manager.canRedo()) return false;
    this.manager.redo();
    return true;
  }

  stopCapturing(): void {
    this.manager.stopCapturing();
  }

  clear(): void {
    this.manager.clear();
  }

  getSnapshot(): UndoStateSnapshot {
    return {
      canUndo: this.manager.canUndo(),
      canRedo: this.manager.canRedo(),
      undoCount: this.manager.undoStack.length,
      redoCount: this.manager.redoStack.length,
      historyResetCount: this.historyResetCount,
    };
  }

  subscribe(callback: (state: UndoStateSnapshot) => void): () => void {
    this.listeners.add(callback);
    callback(this.getSnapshot());
    return () => {
      this.listeners.delete(callback);
    };
  }

  destroy(): void {
    this.cleanupFns.forEach((fn) => fn());
    this.cleanupFns = [];
    this.listeners.clear();
    this.manager.destroy();
  }
}
