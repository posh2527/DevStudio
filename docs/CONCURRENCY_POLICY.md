# Concurrency & Personal Undo Policy

## Conflict-Resolution Policies (Yjs CRDT)
1. **Concurrent Text (`Y.Text`)**: Sticky notes and labels use character-level `insertText` / `deleteText` inside atomic `Y.Doc` transactions; non-overlapping edits from offline clients merge cleanly on reconnect.
2. **Concurrent Object Properties (`Y.Map`)**: Independently editable properties (`x`, `y`, `width`, `height`, `fill`, `stroke`, `rotation`) are stored as separate keys. Changing color while another user resizes preserves both edits. Simultaneous writes to the same scalar key resolve deterministically via Yjs clientID ordering.
3. **Concurrent Movement (Additive Deltas)**: `moveObject(id, dx, dy)` appends an operation `{ dx, dy }` keyed by unique UUID into the object's `moves` `Y.Map` and resolves `x = baseX + sum(dx)`, `y = baseY + sum(dy)`.
4. **Concurrent Deletion**: Deleting an object removes its key from the `objects` `Y.Map`. Concurrent property edits to a deleted object do not resurrect it.

## Selective Personal Undo (`Y.UndoManager`)
- Implemented in `src/collaboration/undoManager.ts` (`PersonalUndoController`).
- `trackedOrigins` is restricted to `LOCAL_USER_ORIGIN` (`'devstudio:local-user'`), excluding remote collaborator updates and IndexedDB hydration.
- Bounded history budget: `DEFAULT_UNDO_HISTORY_BUDGET = 100` actions; exceeding the budget triggers `manager.clear(true, false)` and increments `historyResetCount`.
- Destroyed automatically when leaving or switching projects.
