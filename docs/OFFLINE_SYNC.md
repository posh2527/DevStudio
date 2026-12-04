# Offline-First Persistence & Service Worker Strategy

## IndexedDB Persistence (`y-indexeddb`)
- **Single document**: `IndexeddbPersistence` attaches to the exact same `Y.Doc` instance used by `WebsocketProvider` in `src/collaboration/collaborationService.ts`.
- **User + Project namespacing**: Databases are named `devstudio:yjs:<userId>:<projectId>` so different authenticated accounts on the same browser do not share persisted offline state.
- **Storage quota handling**: Initialization and storage errors are captured in `storageError` and surfaced in the workspace `PerformanceDiagnosticPanel` without blocking local canvas interaction.

## Service Worker (`public/sw.js`)
- Registered in production builds (`src/main.tsx`).
- **Cached**: Static app shell (`/`, `/index.html`, `/favicon.svg`) and static JS/CSS/font bundles (`/assets/*`).
- **Never cached**: `/api/*` authentication/REST responses and `/ws*` WebSocket/Yjs traffic.
- **Cache versioning**: Uses `devstudio-shell-v1` and deletes obsolete caches on `activate`.

## Security Notes
- Storage namespaces isolate accounts cleanly in normal operation, though client-side IndexedDB is not a security boundary against malicious scripts executing within the same origin.
- Revoking a user's project membership on the server blocks future WebSocket/API access on reconnect, but cannot immediately erase already-persisted local IndexedDB data while a device remains offline.
