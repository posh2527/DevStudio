# Performance Engineering & Benchmark Report

## Implemented Optimizations
- **Viewport Culling**: `InteractiveCanvas` filters `nodes` against the current pan/zoom world viewport plus a `160 / zoom` overscan buffer, rendering only visible nodes (plus selected nodes).
- **Direct Pan & Non-Passive Wheel Zoom**: Left-click drag on empty canvas pans directly; native `{ passive: false }` wheel listener prevents full-page browser zoom.
- **Throttled Awareness**: `AwarenessManager` throttles cursor and drag-preview broadcasts to ~20 updates/sec (`50ms` interval).
- **Live Diagnostic Panel**: `PerformanceDiagnosticPanel.tsx` measures real `requestAnimationFrame` FPS, average FPS, frame time (ms), dropped frames (`>20ms`), total vs rendered objects, `Y.Doc` encoded byte size, and update counts (pausing when `document.hidden` is true).

## Measured Automated Benchmark (Node.js v24.18.0)
- **Test**: `tests/collaboration/collaboration.test.ts` — `stress benchmark: 1,000 canvas objects sync and encode cleanly`
- **Workload**: Create 1,000 canvas objects (`rectangle` + `architecture-block`) on `docA`, encode full state via `Y.encodeStateAsUpdate(docA)`, and apply to `docB` via `Y.applyUpdate(docB, encoded)`.
- **Measured Result**: **82.45 ms** total for 1,000-object creation, binary encoding, and full CRDT replication (all 1,000 objects verified present on `docB`).
