# Task 4 — Real-Time Collaboration Engine Integration Guide

## 1. Architecture Overview

DevStudio's real-time collaboration engine synchronizes shared canvas state across clients using **Yjs v13** CRDTs over **y-websocket** and a standalone Node.js WebSocket server (`@y/websocket-server@0.1.1`).

```text
User A Client (React + Y.Doc + WebsocketProvider)
        │
        ▼ (incremental binary Yjs updates + Awareness)
WebSocket Sync Server (ws://localhost:1234, room = projectId)
        │
        ▼
User B Client (React + Y.Doc + WebsocketProvider)
```

- **Local-first**: Mutations apply immediately to the local `Y.Doc` without waiting for server acknowledgment.
- **Room isolation**: Each `projectId` maps to an isolated Yjs room.
- **Shared collections** on each `Y.Doc`:
  - `objects`: `Y.Map<Y.Map<unknown>>` (nested `Y.Map` per object, `Y.Text` for `text`, `moves` `Y.Map` for additive movement deltas)
  - `connectors`: `Y.Map<Y.Map<unknown>>` (referencing `sourceId` and `targetId`)
  - `boards`: `Y.Map<Y.Map<unknown>>`

## 2. Dependency Versions

- `yjs`: `13.6.33`
- `y-websocket`: `3.1.0`
- `y-protocols`: `1.0.7`
- `@y/websocket-server`: `0.1.1` (in `sync-server/`)
- `ws`: `8.23.1`

## 3. Running Standalone

```powershell
# Terminal 1: Start WebSocket sync server (ws://127.0.0.1:1234)
npm run dev:server

# Terminal 2: Start Vite frontend (http://localhost:5173)
npm run dev
```

Open `http://localhost:5173/dev/collaboration-test` in two separate browser profiles to test multi-user sync, room isolation, and awareness.

## 4. Shared TypeScript Interfaces

Defined in `shared/types/canvas.ts` and re-exported from `src/collaboration/index.ts`:

- `CanvasObject`, `CanvasObjectType`, `CreateCanvasObjectInput`, `UpdateCanvasObjectProperties`
- `CanvasConnector`, `CreateConnectorInput`, `UpdateConnectorProperties`
- `CollaboratorAwarenessState`, `CursorPoint`, `DragPreviewState`, `ConnectionStatus`

## 5. Exported Collaboration API

### `useCollaboration(options)` (`src/collaboration/useCollaboration.ts`)

Returns:
- State: `objects`, `connectors`, `collaborators`, `connectionStatus`, `isSynced`, `document`, `sharedCollections`
- Lifecycle: `connect()`, `disconnect()`
- Objects: `addObject(input)`, `moveObject(id, dx, dy)`, `updateObject(id, props)`, `deleteObject(id)`
- Text: `insertText(id, index, text)`, `deleteText(id, index, length)`
- Connectors: `addConnector(input)`, `updateConnector(id, props)`, `deleteConnector(id)`
- Awareness: `updateCursorPosition(pos)`, `updateSelectedObjects(ids)`, `updateActiveBoard(boardId)`, `updateDragPreview(preview)`

### `createCollaborationService()` (`src/collaboration/collaborationService.ts`)

Provides the framework-agnostic `CollaborationService` interface with `initializeCollaboration(config)`, `getDocument()`, `getSharedCollections()`, and `subscribeToObjects` / `subscribeToConnectors` / `subscribeToConnectionStatus` / `subscribeToCollaborators` / `subscribeToUpdates`.

## 6. Integration Contracts for Other Tasks

- **Task 1 (Dashboard)**: Route `/workspace/:projectId` already exists in `src/App.tsx`. Pass `projectId` and current user info into `useCollaboration`.
- **Task 2 (Konva Canvas)**: Consume `objects` and `connectors` snapshots. During drag, call `updateDragPreview(...)`; on drag end, call `moveObject(id, deltaX, deltaY)`.
- **Task 3 (REST Backend)**: Inject `AuthorizeConnectionFn` into `createAuthorizer(config, customVerifier)` in `sync-server/src/authorization.ts` to validate `token` + `projectId` membership before WebSocket upgrade. Set `SYNC_DEV_AUTH_MODE=false` in production.
- **Task 5 (Offline Persistence)**: Attach `y-indexeddb` (`new IndexeddbPersistence(projectId, doc)`) to `document` returned by `useCollaboration` / `getDocument()`.
- **Task 6 (Personal Undo)**: Attach `new Y.UndoManager([objects, connectors], { trackedOrigins: new Set([LOCAL_USER_ORIGIN]) })` using `LOCAL_USER_ORIGIN` (`'devstudio:local-user'`).
- **Task 7 (Component Library)**: Create all predefined engineering components via `addObject({ type: 'architecture-block' | 'ui-component' | ..., ... })`.
- **Task 8 (Performance Monitoring)**: Subscribe to `subscribeToUpdates(event)` and read `connectionStatus`, `isSynced`, `objects.length`, and `collaborators.length`.

## 7. Testing & Known Limitations

Run automated collaboration unit tests:

```powershell
npm run test:collab
```

- **Known limitations**: Server persistence uses debounced binary snapshots (`<SYNC_STORAGE_PATH>/<room>.bin`) suitable for hackathon/dev recovery; horizontal multi-instance scaling would require Redis/PubSub + shared database storage.
