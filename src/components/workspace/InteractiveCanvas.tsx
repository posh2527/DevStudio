import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { COLOR_PALETTE } from '../../data/studioPresets';
import type {
  CanvasConnector,
  CanvasNode,
  CanvasNodeKind,
  CanvasTool,
  CanvasViewport,
  PortSide,
  RemoteCursor,
  StudioMode,
} from '../../types/canvas';
import { cn } from '../../utils/format';
import { CanvasNodeItem } from './CanvasNodeItem';
import {
  computeConnectorPath,
  findClosestPort,
  getPortPosition,
} from './canvasUtils';

interface InteractiveCanvasProps {
  studio: StudioMode;
  nodes: CanvasNode[];
  connectors: CanvasConnector[];
  viewport: CanvasViewport;
  activeTool: CanvasTool;
  selectedNodeIds: string[];
  selectedConnectorId: string | null;
  snapToGrid: boolean;
  remoteCursors: RemoteCursor[];
  onSetActiveTool: (tool: CanvasTool) => void;
  onSelectNodes: (ids: string[]) => void;
  onSelectConnector: (id: string | null) => void;
  onViewportChange: (
    updater: CanvasViewport | ((prev: CanvasViewport) => CanvasViewport),
  ) => void;
  onAddNode: (kind: CanvasNodeKind, x: number, y: number) => void;
  onAddMindMapBranch: (parentId: string) => void;
  onPreviewTransforms: (
    updates: Array<{ id: string; patch: Partial<CanvasNode> }>,
  ) => void;
  onCommitSnapshots: (before: CanvasNode[], description: string) => void;
  onCommitEdit: (nodeId: string, title: string, body: string) => void;
  onAddConnector: (
    sourceId: string,
    targetId: string,
    sourcePort: PortSide,
    targetPort: PortSide,
  ) => void;
  onUpdateConnectorLabel: (connectorId: string, label: string) => void;
  onDeleteSelection: () => void;
  onDuplicateSelection: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onBroadcastCursor: (x: number, y: number) => void;
  canvasSizeRef: React.MutableRefObject<{ width: number; height: number }>;
  onRenderedCountChange?: (count: number) => void;
}

type InteractionState =
  | {
      type: 'pan';
      startClientX: number;
      startClientY: number;
      startPanX: number;
      startPanY: number;
    }
  | {
      type: 'drag';
      startWorldX: number;
      startWorldY: number;
      snapshots: CanvasNode[];
    }
  | {
      type: 'resize';
      node: CanvasNode;
      corner: 'nw' | 'ne' | 'sw' | 'se';
      startWorldX: number;
      startWorldY: number;
    }
  | {
      type: 'marquee';
      startWorldX: number;
      startWorldY: number;
      currentWorldX: number;
      currentWorldY: number;
    }
  | {
      type: 'connect';
      sourceId: string;
      sourcePort: PortSide;
      currentWorldX: number;
      currentWorldY: number;
      hoverTargetId: string | null;
      hoverTargetPort: PortSide | null;
    };

export function InteractiveCanvas({
  studio,
  nodes,
  connectors,
  viewport,
  activeTool,
  selectedNodeIds,
  selectedConnectorId,
  snapToGrid,
  remoteCursors,
  onSetActiveTool,
  onSelectNodes,
  onSelectConnector,
  onViewportChange,
  onAddNode,
  onAddMindMapBranch,
  onPreviewTransforms,
  onCommitSnapshots,
  onCommitEdit,
  onAddConnector,
  onUpdateConnectorLabel,
  onDeleteSelection,
  onDuplicateSelection,
  onUndo,
  onRedo,
  onBroadcastCursor,
  canvasSizeRef,
  onRenderedCountChange,
}: InteractiveCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [spacePressed, setSpacePressed] = useState(false);
  const [interaction, setInteraction] = useState<InteractionState | null>(null);
  const [editingConnectorId, setEditingConnectorId] = useState<string | null>(
    null,
  );
  const [connectorDraftLabel, setConnectorDraftLabel] = useState('');

  const [canvasSize, setCanvasSize] = useState({ width: 960, height: 640 });

  const interactionRef = useRef<InteractionState | null>(null);
  const viewportRef = useRef(viewport);
  const nodesRef = useRef(nodes);
  const rafPendingRef = useRef<number | null>(null);
  const lastCursorBroadcastRef = useRef<number>(0);

  useEffect(() => {
    interactionRef.current = interaction;
    viewportRef.current = viewport;
    nodesRef.current = nodes;
  });

  // Track container dimensions for Fit-to-Screen and Minimap
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const nextSize = { width: rect.width, height: rect.height };
      canvasSizeRef.current = nextSize;
      setCanvasSize(nextSize);
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [canvasSizeRef]);

  const clientToWorld = useCallback((clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    const vp = viewportRef.current;
    return {
      x: (clientX - rect.left - vp.panX) / vp.zoom,
      y: (clientY - rect.top - vp.panY) / vp.zoom,
    };
  }, []);

  const snap = useCallback(
    (val: number) => (snapToGrid ? Math.round(val / 16) * 16 : Math.round(val)),
    [snapToGrid],
  );

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.code === 'Space' && !isInput) {
        e.preventDefault();
        setSpacePressed(true);
        return;
      }

      if (isInput) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          onRedo();
        } else {
          onUndo();
        }
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        onRedo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        onDuplicateSelection();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        onSelectNodes(nodesRef.current.map((n) => n.id));
        onSelectConnector(null);
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        onDeleteSelection();
        return;
      }

      if (e.key === 'Escape') {
        onSelectNodes([]);
        onSelectConnector(null);
        setInteraction(null);
        onSetActiveTool('select');
        return;
      }

      if (e.key === 'Tab' && selectedNodeIds.length === 1) {
        const sel = nodesRef.current.find((n) => n.id === selectedNodeIds[0]);
        if (
          sel &&
          (sel.kind === 'mindmap-root' || sel.kind === 'mindmap-node')
        ) {
          e.preventDefault();
          onAddMindMapBranch(sel.id);
          return;
        }
      }

      if (!e.metaKey && !e.ctrlKey && !e.altKey) {
        const k = e.key.toLowerCase();
        if (k === 'v') onSetActiveTool('select');
        if (k === 'h') onSetActiveTool('pan');
        if (k === 'c') onSetActiveTool('connector');
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpacePressed(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [
    onAddMindMapBranch,
    onDeleteSelection,
    onDuplicateSelection,
    onRedo,
    onSelectConnector,
    onSelectNodes,
    onSetActiveTool,
    onUndo,
    selectedNodeIds,
  ]);

  // Mouse wheel zoom toward cursor (or Shift+wheel pan)
  const handleWheel = useCallback(
    (e: WheelEvent) => {
      e.preventDefault();
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;

      if (e.shiftKey) {
        onViewportChange((vp) => ({
          ...vp,
          panX: vp.panX - e.deltaY * 0.8 - e.deltaX * 0.8,
        }));
        return;
      }

      const factor = e.deltaY < 0 ? 1.09 : 0.91;
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      onViewportChange((vp) => {
        const nextZoom = Math.min(2.2, Math.max(0.22, vp.zoom * factor));
        const ratio = nextZoom / vp.zoom;
        return {
          zoom: Number(nextZoom.toFixed(3)),
          panX: mouseX - (mouseX - vp.panX) * ratio,
          panY: mouseY - (mouseY - vp.panY) * ratio,
        };
      });
    },
    [onViewportChange],
  );

  const handleCanvasPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (e.button === 1 || activeTool === 'pan' || spacePressed) {
        e.preventDefault();
        setInteraction({
          type: 'pan',
          startClientX: e.clientX,
          startClientY: e.clientY,
          startPanX: viewportRef.current.panX,
          startPanY: viewportRef.current.panY,
        });
        return;
      }

      if (e.button !== 0) return;
      const world = clientToWorld(e.clientX, e.clientY);
      onSelectNodes([]);
      onSelectConnector(null);
      if (e.shiftKey) {
        setInteraction({
          type: 'marquee',
          startWorldX: world.x,
          startWorldY: world.y,
          currentWorldX: world.x,
          currentWorldY: world.y,
        });
      } else {
        setInteraction({
          type: 'pan',
          startClientX: e.clientX,
          startClientY: e.clientY,
          startPanX: viewportRef.current.panX,
          startPanY: viewportRef.current.panY,
        });
      }
    },
    [
      activeTool,
      clientToWorld,
      onSelectConnector,
      onSelectNodes,
      spacePressed,
    ],
  );

  const handlePointerDownNode = useCallback(
    (e: React.PointerEvent, node: CanvasNode) => {
      if (e.button === 1 || activeTool === 'pan' || spacePressed) {
        return; // Let canvas pan handle it
      }
      e.stopPropagation();

      if (activeTool === 'connector') {
        const world = clientToWorld(e.clientX, e.clientY);
        const port = findClosestPort(node, world);
        setInteraction({
          type: 'connect',
          sourceId: node.id,
          sourcePort: port,
          currentWorldX: world.x,
          currentWorldY: world.y,
          hoverTargetId: null,
          hoverTargetPort: null,
        });
        return;
      }

      const isAlreadySelected = selectedNodeIds.includes(node.id);
      let nextSelection = selectedNodeIds;
      if (e.shiftKey) {
        nextSelection = isAlreadySelected
          ? selectedNodeIds.filter((id) => id !== node.id)
          : [...selectedNodeIds, node.id];
      } else if (!isAlreadySelected) {
        nextSelection = [node.id];
      }

      onSelectNodes(nextSelection);
      onSelectConnector(null);

      if (node.locked) return;

      const world = clientToWorld(e.clientX, e.clientY);
      const selectedSet = new Set(nextSelection);
      const snapshots = nodesRef.current
        .filter((n) => selectedSet.has(n.id) && !n.locked)
        .map((n) => ({ ...n }));

      if (snapshots.length > 0) {
        setInteraction({
          type: 'drag',
          startWorldX: world.x,
          startWorldY: world.y,
          snapshots,
        });
      }
    },
    [
      activeTool,
      clientToWorld,
      onSelectConnector,
      onSelectNodes,
      selectedNodeIds,
      spacePressed,
    ],
  );

  const handleStartConnector = useCallback(
    (e: React.PointerEvent, nodeId: string, port: PortSide) => {
      e.stopPropagation();
      const world = clientToWorld(e.clientX, e.clientY);
      setInteraction({
        type: 'connect',
        sourceId: nodeId,
        sourcePort: port,
        currentWorldX: world.x,
        currentWorldY: world.y,
        hoverTargetId: null,
        hoverTargetPort: null,
      });
    },
    [clientToWorld],
  );

  const handleCompleteConnector = useCallback(
    (targetId: string, targetPort: PortSide) => {
      const current = interactionRef.current;
      if (current?.type === 'connect' && current.sourceId !== targetId) {
        onAddConnector(
          current.sourceId,
          targetId,
          current.sourcePort,
          targetPort,
        );
        setInteraction(null);
      }
    },
    [onAddConnector],
  );

  const handleStartResize = useCallback(
    (
      e: React.PointerEvent,
      node: CanvasNode,
      corner: 'nw' | 'ne' | 'sw' | 'se',
    ) => {
      e.stopPropagation();
      const world = clientToWorld(e.clientX, e.clientY);
      setInteraction({
        type: 'resize',
        node: { ...node },
        corner,
        startWorldX: world.x,
        startWorldY: world.y,
      });
    },
    [clientToWorld],
  );

  // Global pointermove / pointerup with rAF throttling for 60 FPS
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastCursorBroadcastRef.current > 90) {
        lastCursorBroadcastRef.current = now;
        const w = clientToWorld(e.clientX, e.clientY);
        onBroadcastCursor(Math.round(w.x), Math.round(w.y));
      }

      const active = interactionRef.current;
      if (!active) return;

      if (rafPendingRef.current !== null) {
        window.cancelAnimationFrame(rafPendingRef.current);
      }

      const clientX = e.clientX;
      const clientY = e.clientY;

      rafPendingRef.current = window.requestAnimationFrame(() => {
        rafPendingRef.current = null;
        const curr = interactionRef.current;
        if (!curr) return;

        if (curr.type === 'pan') {
          const dx = clientX - curr.startClientX;
          const dy = clientY - curr.startClientY;
          onViewportChange((vp) => ({
            ...vp,
            panX: curr.startPanX + dx,
            panY: curr.startPanY + dy,
          }));
          return;
        }

        const world = clientToWorld(clientX, clientY);

        if (curr.type === 'drag') {
          const dx = world.x - curr.startWorldX;
          const dy = world.y - curr.startWorldY;
          onPreviewTransforms(
            curr.snapshots.map((snapNode) => ({
              id: snapNode.id,
              patch: {
                x: snap(snapNode.x + dx),
                y: snap(snapNode.y + dy),
              },
            })),
          );
          return;
        }

        if (curr.type === 'resize') {
          const dx = world.x - curr.startWorldX;
          const dy = world.y - curr.startWorldY;
          const n = curr.node;
          const minW = 120;
          const minH = 56;
          let { x, y, width, height } = n;

          if (curr.corner.includes('e')) {
            width = Math.max(minW, snap(n.width + dx));
          }
          if (curr.corner.includes('s')) {
            height = Math.max(minH, snap(n.height + dy));
          }
          if (curr.corner.includes('w')) {
            const newW = Math.max(minW, snap(n.width - dx));
            x = n.x + (n.width - newW);
            width = newW;
          }
          if (curr.corner.includes('n')) {
            const newH = Math.max(minH, snap(n.height - dy));
            y = n.y + (n.height - newH);
            height = newH;
          }

          onPreviewTransforms([{ id: n.id, patch: { x, y, width, height } }]);
          return;
        }

        if (curr.type === 'marquee') {
          setInteraction({
            ...curr,
            currentWorldX: world.x,
            currentWorldY: world.y,
          });
          return;
        }

        if (curr.type === 'connect') {
          const hit = nodesRef.current.find(
            (n) =>
              n.id !== curr.sourceId &&
              world.x >= n.x - 10 &&
              world.x <= n.x + n.width + 10 &&
              world.y >= n.y - 10 &&
              world.y <= n.y + n.height + 10,
          );
          setInteraction({
            ...curr,
            currentWorldX: world.x,
            currentWorldY: world.y,
            hoverTargetId: hit?.id ?? null,
            hoverTargetPort: hit ? findClosestPort(hit, world) : null,
          });
        }
      });
    };

    const handlePointerUp = () => {
      const curr = interactionRef.current;
      if (!curr) return;

      if (curr.type === 'drag') {
        onCommitSnapshots(
          curr.snapshots,
          curr.snapshots.length > 1
            ? `Move ${curr.snapshots.length} objects`
            : `Move ${curr.snapshots[0].title}`,
        );
      } else if (curr.type === 'resize') {
        onCommitSnapshots([curr.node], `Resize ${curr.node.title}`);
      } else if (curr.type === 'marquee') {
        const minX = Math.min(curr.startWorldX, curr.currentWorldX);
        const minY = Math.min(curr.startWorldY, curr.currentWorldY);
        const maxX = Math.max(curr.startWorldX, curr.currentWorldX);
        const maxY = Math.max(curr.startWorldY, curr.currentWorldY);

        if (maxX - minX > 6 || maxY - minY > 6) {
          const hits = nodesRef.current
            .filter(
              (n) =>
                n.x + n.width >= minX &&
                n.x <= maxX &&
                n.y + n.height >= minY &&
                n.y <= maxY,
            )
            .map((n) => n.id);
          onSelectNodes(hits);
        }
      } else if (
        curr.type === 'connect' &&
        curr.hoverTargetId &&
        curr.hoverTargetPort
      ) {
        onAddConnector(
          curr.sourceId,
          curr.hoverTargetId,
          curr.sourcePort,
          curr.hoverTargetPort,
        );
      }

      setInteraction(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      if (rafPendingRef.current !== null) {
        window.cancelAnimationFrame(rafPendingRef.current);
      }
    };
  }, [
    clientToWorld,
    onAddConnector,
    onBroadcastCursor,
    onCommitSnapshots,
    onPreviewTransforms,
    onSelectNodes,
    onViewportChange,
    snap,
  ]);

  // Drop handler for palette drag-and-drop
  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const kind = e.dataTransfer.getData('application/devstudio-kind') as
        | CanvasNodeKind
        | '';
      if (!kind) return;
      const world = clientToWorld(e.clientX, e.clientY);
      onAddNode(kind, world.x - 95, world.y - 45);
    },
    [clientToWorld, onAddNode],
  );

  const nodeMap = useMemo(
    () => new Map(nodes.map((n) => [n.id, n])),
    [nodes],
  );

  const selectedSet = useMemo(
    () => new Set(selectedNodeIds),
    [selectedNodeIds],
  );

  const visibleNodes = useMemo(() => {
    const { width, height } = canvasSizeRef.current;
    const zoom = Math.max(0.25, viewport.zoom);
    const overscan = 160 / zoom;
    const minX = -viewport.panX / zoom - overscan;
    const minY = -viewport.panY / zoom - overscan;
    const maxX = (width - viewport.panX) / zoom + overscan;
    const maxY = (height - viewport.panY) / zoom + overscan;
    return nodes.filter(
      (node) =>
        selectedSet.has(node.id) ||
        (node.x + node.width >= minX &&
          node.x <= maxX &&
          node.y + node.height >= minY &&
          node.y <= maxY),
    );
  }, [
    nodes,
    viewport.panX,
    viewport.panY,
    viewport.zoom,
    canvasSizeRef,
    selectedSet,
  ]);

  useEffect(() => {
    onRenderedCountChange?.(visibleNodes.length);
  }, [visibleNodes.length, onRenderedCountChange]);

  const gridSize = 24 * viewport.zoom;
  const gridOffsetX = ((viewport.panX % gridSize) + gridSize) % gridSize;
  const gridOffsetY = ((viewport.panY % gridSize) + gridSize) % gridSize;

  // Minimap bounds
  const minimapData = useMemo(() => {
    if (nodes.length === 0) return null;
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
    const pad = 120;
    minX -= pad;
    minY -= pad;
    maxX += pad;
    maxY += pad;
    return {
      minX,
      minY,
      width: Math.max(400, maxX - minX),
      height: Math.max(300, maxY - minY),
    };
  }, [nodes]);

  const previewConnector = useMemo(() => {
    if (interaction?.type !== 'connect') return null;
    const src = nodeMap.get(interaction.sourceId);
    if (!src) return null;
    const startPt = getPortPosition(src, interaction.sourcePort);
    const targetNode = interaction.hoverTargetId
      ? nodeMap.get(interaction.hoverTargetId)
      : null;
    const endPt =
      targetNode && interaction.hoverTargetPort
        ? getPortPosition(targetNode, interaction.hoverTargetPort)
        : { x: interaction.currentWorldX, y: interaction.currentWorldY };
    return computeConnectorPath(
      startPt,
      endPt,
      interaction.sourcePort,
      interaction.hoverTargetPort ?? 'left',
      'curved',
    );
  }, [interaction, nodeMap]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [handleWheel]);

  return (
    <div
      ref={containerRef}
      onPointerDown={handleCanvasPointerDown}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
      }}
      onDrop={handleDrop}
      className={cn(
        'relative flex-1 overflow-hidden bg-[#090B10] select-none',
        activeTool === 'pan' || spacePressed
          ? interaction?.type === 'pan'
            ? 'cursor-grabbing'
            : 'cursor-grab'
          : activeTool === 'connector'
            ? 'cursor-crosshair'
            : 'cursor-default',
      )}
    >
      {/* Synchronized Studio Grid Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={
          studio === 'architecture'
            ? {
                backgroundImage: `linear-gradient(to right, rgba(45, 52, 72, 0.25) 1px, transparent 1px), linear-gradient(to bottom, rgba(45, 52, 72, 0.25) 1px, transparent 1px)`,
                backgroundSize: `${gridSize}px ${gridSize}px`,
                backgroundPosition: `${gridOffsetX}px ${gridOffsetY}px`,
              }
            : {
                backgroundImage: `radial-gradient(circle, rgba(71, 85, 105, 0.42) ${Math.max(0.8, 1.1 * viewport.zoom)}px, transparent 1px)`,
                backgroundSize: `${gridSize}px ${gridSize}px`,
                backgroundPosition: `${gridOffsetX}px ${gridOffsetY}px`,
              }
        }
      />

      {/* Hardware-accelerated 60 FPS World Layer */}
      <div
        className="absolute top-0 left-0 origin-top-left will-change-transform"
        style={{
          transform: `translate3d(${viewport.panX}px, ${viewport.panY}px, 0) scale(${viewport.zoom})`,
        }}
      >
        {/* SVG Connectors Layer */}
        <svg
          className="pointer-events-none absolute top-0 left-0 overflow-visible"
          width="1"
          height="1"
        >
          <defs>
            {Object.entries(COLOR_PALETTE).map(([token, entry]) => (
              <g key={token}>
                <marker
                  id={`arrow-end-${token}`}
                  markerWidth="10"
                  markerHeight="10"
                  refX="8"
                  refY="5"
                  orient="auto"
                >
                  <path d="M 0 1 L 8 5 L 0 9 z" fill={entry.hex} />
                </marker>
                <marker
                  id={`arrow-start-${token}`}
                  markerWidth="10"
                  markerHeight="10"
                  refX="2"
                  refY="5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 8 5 L 0 9 z" fill={entry.hex} />
                </marker>
              </g>
            ))}
            <marker
              id="arrow-end-selected"
              markerWidth="10"
              markerHeight="10"
              refX="8"
              refY="5"
              orient="auto"
            >
              <path d="M 0 1 L 8 5 L 0 9 z" fill="#A5B4FC" />
            </marker>
          </defs>

          {connectors.map((conn) => {
            const src = nodeMap.get(conn.sourceId);
            const dst = nodeMap.get(conn.targetId);
            if (!src || !dst) return null;

            const startPt = getPortPosition(src, conn.sourcePort);
            const endPt = getPortPosition(dst, conn.targetPort);
            const { d, midX, midY } = computeConnectorPath(
              startPt,
              endPt,
              conn.sourcePort,
              conn.targetPort,
              conn.routing,
            );
            const isSelected = conn.id === selectedConnectorId;
            const colorHex = COLOR_PALETTE[conn.color]?.hex ?? '#6366F1';
            const dashArray =
              conn.lineStyle === 'dashed'
                ? '7 5'
                : conn.lineStyle === 'dotted'
                  ? '2 4'
                  : undefined;

            return (
              <g key={conn.id} className="pointer-events-auto">
                {/* Wide invisible hit target */}
                <path
                  d={d}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={16}
                  className="cursor-pointer"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onSelectConnector(conn.id);
                    onSelectNodes([]);
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    setEditingConnectorId(conn.id);
                    setConnectorDraftLabel(conn.label);
                  }}
                />
                {/* Visible edge */}
                <path
                  d={d}
                  fill="none"
                  stroke={isSelected ? '#A5B4FC' : colorHex}
                  strokeOpacity={isSelected ? 1 : 0.8}
                  strokeWidth={isSelected ? 2.6 : 1.9}
                  strokeDasharray={dashArray}
                  markerEnd={
                    conn.direction === 'forward' || conn.direction === 'both'
                      ? isSelected
                        ? 'url(#arrow-end-selected)'
                        : `url(#arrow-end-${conn.color})`
                      : undefined
                  }
                  markerStart={
                    conn.direction === 'both'
                      ? `url(#arrow-start-${conn.color})`
                      : undefined
                  }
                  className="pointer-events-none"
                />

                {/* Connector label pill */}
                {(conn.label || isSelected) &&
                  editingConnectorId !== conn.id && (
                    <g
                      transform={`translate(${midX}, ${midY})`}
                      className="cursor-pointer"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        onSelectConnector(conn.id);
                        onSelectNodes([]);
                      }}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        setEditingConnectorId(conn.id);
                        setConnectorDraftLabel(conn.label);
                      }}
                    >
                      <rect
                        x={-Math.max(28, conn.label.length * 3.8 + 14)}
                        y={-11}
                        width={Math.max(56, conn.label.length * 7.6 + 28)}
                        height={22}
                        rx={6}
                        fill="#121520"
                        stroke={isSelected ? '#818CF8' : '#2D3244'}
                        strokeWidth={1}
                      />
                      <text
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill={conn.label ? '#E2E6F0' : '#7D859A'}
                        fontSize="10.5"
                        fontFamily="Inter, sans-serif"
                        fontWeight="500"
                      >
                        {conn.label || 'Double-click'}
                      </text>
                    </g>
                  )}
              </g>
            );
          })}

          {/* Live connector drag preview */}
          {previewConnector && (
            <path
              d={previewConnector.d}
              fill="none"
              stroke="#34D399"
              strokeWidth={2}
              strokeDasharray="6 4"
            />
          )}
        </svg>

        {/* Inline connector label editor overlay */}
        {editingConnectorId &&
          (() => {
            const conn = connectors.find((c) => c.id === editingConnectorId);
            const src = conn ? nodeMap.get(conn.sourceId) : null;
            const dst = conn ? nodeMap.get(conn.targetId) : null;
            if (!conn || !src || !dst) return null;
            const { midX, midY } = computeConnectorPath(
              getPortPosition(src, conn.sourcePort),
              getPortPosition(dst, conn.targetPort),
              conn.sourcePort,
              conn.targetPort,
              conn.routing,
            );
            return (
              <input
                autoFocus
                type="text"
                value={connectorDraftLabel}
                onChange={(e) => setConnectorDraftLabel(e.target.value)}
                onPointerDown={(e) => e.stopPropagation()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    onUpdateConnectorLabel(conn.id, connectorDraftLabel.trim());
                    setEditingConnectorId(null);
                  } else if (e.key === 'Escape') {
                    setEditingConnectorId(null);
                  }
                }}
                onBlur={() => {
                  onUpdateConnectorLabel(conn.id, connectorDraftLabel.trim());
                  setEditingConnectorId(null);
                }}
                placeholder="Protocol / label..."
                style={{
                  left: midX - 64,
                  top: midY - 14,
                }}
                className="absolute z-50 h-7 w-32 rounded-md border border-indigo-400 bg-[#0F121B] px-2 text-center text-[11px] font-medium text-[#F1F3F9] shadow-xl focus:outline-none"
              />
            );
          })()}

        {/* Nodes Layer (Viewport-culled) */}
        {visibleNodes.map((node) => (
          <CanvasNodeItem
            key={node.id}
            node={node}
            isSelected={selectedSet.has(node.id)}
            isSingleSelected={
              selectedNodeIds.length === 1 && selectedNodeIds[0] === node.id
            }
            activeTool={activeTool}
            isConnectingTarget={
              interaction?.type === 'connect' &&
              interaction.hoverTargetId === node.id
            }
            onPointerDownNode={handlePointerDownNode}
            onStartConnector={handleStartConnector}
            onCompleteConnector={handleCompleteConnector}
            onStartResize={handleStartResize}
            onCommitEdit={onCommitEdit}
            onAddMindMapBranch={onAddMindMapBranch}
          />
        ))}

        {/* Marquee Selection Box */}
        {interaction?.type === 'marquee' && (
          <div
            className="pointer-events-none absolute z-50 rounded border border-indigo-400/80 bg-indigo-500/12"
            style={{
              left: Math.min(
                interaction.startWorldX,
                interaction.currentWorldX,
              ),
              top: Math.min(
                interaction.startWorldY,
                interaction.currentWorldY,
              ),
              width: Math.abs(
                interaction.currentWorldX - interaction.startWorldX,
              ),
              height: Math.abs(
                interaction.currentWorldY - interaction.startWorldY,
              ),
            }}
          />
        )}

        {/* Live Collaborator Cursors Layer */}
        {remoteCursors.map((cursor) => (
          <div
            key={cursor.userId}
            className="pointer-events-none absolute top-0 left-0 z-50 transition-transform duration-150 ease-out"
            style={{
              transform: `translate3d(${cursor.x}px, ${cursor.y}px, 0)`,
            }}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 18 18"
              fill="none"
              className="drop-shadow-md"
            >
              <path
                d="M2 2L15 7.5L9.2 9.8L7 15.5L2 2Z"
                fill={cursor.color}
                stroke="#0B0C10"
                strokeWidth="1.4"
              />
            </svg>
            <div
              className="ml-3 -mt-1 inline-flex items-center gap-1.5 rounded-full border border-black/30 px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap text-white shadow-lg"
              style={{ backgroundColor: cursor.color }}
            >
              <span>{cursor.name.split(' ')[0]}</span>
              {cursor.activityLabel && (
                <span className="opacity-85 font-normal">
                  • {cursor.activityLabel}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Subtle Canvas Hint Pill */}
      <div className="pointer-events-none absolute bottom-3 left-3 hidden items-center gap-2 rounded-lg border border-[#222634] bg-[#0F121A]/85 px-2.5 py-1 text-[10px] text-[#7D859A] backdrop-blur-xs sm:flex">
        <span>Scroll: Zoom</span>
        <span>•</span>
        <span>Space + Drag: Pan</span>
        <span>•</span>
        <span>Double-click: Edit text</span>
        <span>•</span>
        <span>Drag ports: Connect</span>
      </div>

      {/* Collapsible / Compact Minimap */}
      {minimapData && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const relX = (e.clientX - rect.left) / rect.width;
            const relY = (e.clientY - rect.top) / rect.height;
            const worldX = minimapData.minX + relX * minimapData.width;
            const worldY = minimapData.minY + relY * minimapData.height;
            const cw = canvasSizeRef.current.width || 900;
            const ch = canvasSizeRef.current.height || 600;
            onViewportChange((vp) => ({
              ...vp,
              panX: cw / 2 - worldX * vp.zoom,
              panY: ch / 2 - worldY * vp.zoom,
            }));
          }}
          title="Minimap — click to pan"
          className="absolute right-3 bottom-3 hidden h-24 w-36 cursor-pointer overflow-hidden rounded-lg border border-[#272C3D] bg-[#0D1018]/90 shadow-xl backdrop-blur-xs md:block"
        >
          <svg
            viewBox={`${minimapData.minX} ${minimapData.minY} ${minimapData.width} ${minimapData.height}`}
            className="h-full w-full"
          >
            {nodes.map((n) => (
              <rect
                key={n.id}
                x={n.x}
                y={n.y}
                width={n.width}
                height={n.height}
                rx={12}
                fill={COLOR_PALETTE[n.color]?.hex ?? '#6366F1'}
                fillOpacity={n.kind === 'frame' || n.kind === 'vpc-zone' ? 0.14 : 0.6}
              />
            ))}
            {/* Current viewport rectangle */}
            <rect
              x={-viewport.panX / viewport.zoom}
              y={-viewport.panY / viewport.zoom}
              width={(canvasSize.width || 900) / viewport.zoom}
              height={(canvasSize.height || 600) / viewport.zoom}
              fill="none"
              stroke="#E2E8F0"
              strokeOpacity={0.65}
              strokeWidth={Math.max(8, minimapData.width * 0.01)}
            />
          </svg>
        </div>
      )}
    </div>
  );
}
