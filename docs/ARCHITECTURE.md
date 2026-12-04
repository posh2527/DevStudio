# DevStudio Architecture (Cache-Minimized Local-First)

## System Topology

```text
Dashboard (React + TypeScript)
   │
   ▼ REST API (Express + Prisma + SQLite)
Project & Auth Service (http://localhost:8080/api)
   │
   ▼ Workspace Route (/workspace/:projectId)
Interactive Studios (Brainstorming / Architecture / UI Design / Presentations)
   │
   ▼ Collaboration Service (src/collaboration/)
Local Y.Doc (Authoritative Shared State)
   ├── y-indexeddb (Offline Persistence: devstudio:yjs:<userId>:<projectId>)
   ├── Y.UndoManager (Personal Undo tracking LOCAL_USER_ORIGIN)
   ├── y-websocket ──► Standalone Sync Server (ws://127.0.0.1:1234)
   │                        └── Binary CRDT Storage (.bin)
   └── Yjs Awareness (Live Cursors & Selection)
```

## Cache-Minimized Principles
- **Single authoritative state**: `Y.Doc` holds `objects`, `connectors`, and `boards` `Y.Map`s; React renders derived snapshots without duplicate authoritative stores.
- **Viewport culling**: `InteractiveCanvas` computes world-space visible bounds with overscan and renders only visible nodes (`visibleNodes`).
- **Incremental updates**: Property updates touch individual keys on nested `Y.Map`s; text edits use `Y.Text` `insert`/`delete`.
- **Resource lifecycle**: `useCollaboration` destroys `Y.UndoManager`, `IndexeddbPersistence`, `WebsocketProvider`, and `Y.Doc` on project switch/unmount.
