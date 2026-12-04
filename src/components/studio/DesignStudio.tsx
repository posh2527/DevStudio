import {
  ArrowRight,
  BarChart3,
  CreditCard,
  Hand,
  Image as ImageIcon,
  LayoutTemplate,
  Monitor,
  MousePointer2,
  PanelTop,
  Plus,
  Smartphone,
  Sparkles,
  Tablet,
  Tag,
  TextCursorInput,
  ToggleLeft,
  Type,
  UserCircle2,
  Users,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent as ReactDragEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { createDesignComponent } from '../../services/studioStorage';
import type { DesignComponentKind, DesignElement } from '../../types/studio';
import { cn } from '../../utils/format';
import { DesignElementRenderer } from './DesignElementRenderer';

type DesignTool = 'select' | 'hand' | 'connector';

interface PaletteItem {
  kind: DesignComponentKind;
  label: string;
  icon: typeof Monitor;
  category: 'frames' | 'components';
}

const PALETTE_ITEMS: PaletteItem[] = [
  { kind: 'desktop-frame', label: 'Desktop Frame', icon: Monitor, category: 'frames' },
  { kind: 'mobile-frame', label: 'Mobile Frame', icon: Smartphone, category: 'frames' },
  { kind: 'tablet-frame', label: 'Tablet Frame', icon: Tablet, category: 'frames' },
  { kind: 'navbar', label: 'Navbar', icon: PanelTop, category: 'components' },
  { kind: 'button', label: 'Button', icon: LayoutTemplate, category: 'components' },
  { kind: 'input', label: 'Input Field', icon: TextCursorInput, category: 'components' },
  { kind: 'card', label: 'Card', icon: CreditCard, category: 'components' },
  { kind: 'text', label: 'Text Block', icon: Type, category: 'components' },
  { kind: 'image', label: 'Image Box', icon: ImageIcon, category: 'components' },
  { kind: 'badge', label: 'Badge', icon: Tag, category: 'components' },
  { kind: 'toggle', label: 'Toggle', icon: ToggleLeft, category: 'components' },
  { kind: 'avatar-row', label: 'Profile Row', icon: UserCircle2, category: 'components' },
  { kind: 'chart', label: 'Chart Card', icon: BarChart3, category: 'components' },
];

type ResizeHandle = 'nw' | 'ne' | 'sw' | 'se' | 'n' | 's' | 'e' | 'w';

interface DesignStudioProps {
  elements: DesignElement[];
  selectedIds: string[];
  onSelectIds: (ids: string[]) => void;
  onChangeElements: (next: DesignElement[], recordHistory?: boolean) => void;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  showCursors: boolean;
  onToggleCursors: () => void;
  onSimulateCollaboratorEdit: () => void;
  fitTrigger: number;
  remoteCursors?: Array<{ id: string; name: string; color: string; x: number; y: number }>;
  onCursorMove?: (x: number, y: number) => void;
}

export function DesignStudio({
  elements,
  selectedIds,
  onSelectIds,
  onChangeElements,
  zoom,
  onZoomChange,
  showCursors,
  onToggleCursors,
  onSimulateCollaboratorEdit,
  fitTrigger,
  remoteCursors = [],
  onCursorMove,
}: DesignStudioProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [tool, setTool] = useState<DesignTool>('select');
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 36, y: 36 });
  const [spacePressed, setSpacePressed] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Marquee selection box in canvas coordinates
  const [marquee, setMarquee] = useState<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  } | null>(null);

  // Live drag / resize / pan ref for smooth 60fps interaction
  const dragStateRef = useRef<
    | {
        mode: 'pan';
        startClientX: number;
        startClientY: number;
        origPanX: number;
        origPanY: number;
      }
    | {
        mode: 'move';
        startCanvasX: number;
        startCanvasY: number;
        initialPositions: Record<
          string,
          { x: number; y: number; x2?: number; y2?: number }
        >;
        snapshot: DesignElement[];
        moved: boolean;
      }
    | {
        mode: 'resize';
        elementId: string;
        handle: ResizeHandle;
        startCanvasX: number;
        startCanvasY: number;
        origX: number;
        origY: number;
        origW: number;
        origH: number;
        snapshot: DesignElement[];
        moved: boolean;
      }
    | {
        mode: 'marquee';
        startCanvasX: number;
        startCanvasY: number;
      }
    | {
        mode: 'connector-draw';
        tempId: string;
        startCanvasX: number;
        startCanvasY: number;
        snapshot: DesignElement[];
      }
    | null
  >(null);

  // Simulated collaborator cursors


  // Fit-to-screen handler
  const fitToScreen = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp || elements.length === 0) {
      setPan({ x: 40, y: 40 });
      onZoomChange(1);
      return;
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const el of elements) {
      if (el.kind === 'connector') {
        const x2 = el.x2 ?? el.x + el.width;
        const y2 = el.y2 ?? el.y;
        minX = Math.min(minX, el.x, x2);
        minY = Math.min(minY, el.y, y2);
        maxX = Math.max(maxX, el.x, x2);
        maxY = Math.max(maxY, el.y, y2);
      } else {
        minX = Math.min(minX, el.x);
        minY = Math.min(minY, el.y);
        maxX = Math.max(maxX, el.x + el.width);
        maxY = Math.max(maxY, el.y + el.height);
      }
    }

    const rect = vp.getBoundingClientRect();
    const contentW = Math.max(100, maxX - minX);
    const contentH = Math.max(100, maxY - minY);
    const pad = 64;
    const nextZoom = Math.min(
      1.2,
      Math.max(
        0.3,
        Math.min(
          (rect.width - pad * 2) / contentW,
          (rect.height - pad * 2) / contentH,
        ),
      ),
    );
    const roundedZoom = Math.round(nextZoom * 100) / 100;
    const offsetX = (rect.width - contentW * roundedZoom) / 2 - minX * roundedZoom;
    const offsetY = (rect.height - contentH * roundedZoom) / 2 - minY * roundedZoom;
    onZoomChange(roundedZoom);
    setPan({ x: Math.round(offsetX), y: Math.round(offsetY) });
  }, [elements, onZoomChange]);

  useEffect(() => {
    if (fitTrigger > 0) {
      fitToScreen();
    }
  }, [fitTrigger, fitToScreen]);

  // Keyboard shortcuts (Space to pan, V/H/C tool switch)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      if (isInput) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setSpacePressed(true);
      } else if (e.key.toLowerCase() === 'v' && !e.metaKey && !e.ctrlKey) {
        setTool('select');
      } else if (e.key.toLowerCase() === 'h' && !e.metaKey && !e.ctrlKey) {
        setTool('hand');
      } else if (e.key.toLowerCase() === 'c' && !e.metaKey && !e.ctrlKey) {
        setTool('connector');
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpacePressed(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const snap = useCallback(
    (val: number) => (snapToGrid ? Math.round(val / 8) * 8 : Math.round(val)),
    [snapToGrid],
  );

  const clientToCanvas = useCallback(
    (clientX: number, clientY: number) => {
      const rect = viewportRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      return {
        x: (clientX - rect.left - pan.x) / zoom,
        y: (clientY - rect.top - pan.y) / zoom,
      };
    },
    [pan, zoom],
  );

  const nextZIndex = useMemo(
    () => elements.reduce((max, el) => Math.max(max, el.zIndex), 0) + 1,
    [elements],
  );

  const handleAddComponent = useCallback(
    (kind: DesignComponentKind, atX?: number, atY?: number) => {
      const vp = viewportRef.current?.getBoundingClientRect();
      const centerX = vp ? (vp.width / 2 - pan.x) / zoom - 120 : 200;
      const centerY = vp ? (vp.height / 2 - pan.y) / zoom - 80 : 160;
      const jitter = (elements.length % 5) * 16;
      const el = createDesignComponent(
        kind,
        snap(atX ?? centerX + jitter),
        snap(atY ?? centerY + jitter),
        nextZIndex,
      );
      onChangeElements([...elements, el], true);
      onSelectIds([el.id]);
      setTool('select');
    },
    [elements, nextZIndex, onChangeElements, onSelectIds, pan, snap, zoom],
  );

  const handleDropPreset = useCallback(
    (preset: 'auth-mobile' | 'analytics-web') => {
      const vp = viewportRef.current?.getBoundingClientRect();
      const baseX = snap(vp ? (vp.width / 2 - pan.x) / zoom - 200 : 140);
      const baseY = snap(vp ? (vp.height / 2 - pan.y) / zoom - 220 : 120);
      let z = nextZIndex;

      if (preset === 'auth-mobile') {
        const items: DesignElement[] = [
          createDesignComponent('mobile-frame', baseX, baseY, z++, {
            text: 'Auth Sign-In — 375×812',
          }),
          createDesignComponent('badge', baseX + 24, baseY + 46, z++, {
            text: 'AUTH FLOW',
            fillColor: '#6366F125',
            strokeColor: '#6366F170',
            textColor: '#A5B4FC',
          }),
          createDesignComponent('text', baseX + 24, baseY + 90, z++, {
            width: 250,
            height: 36,
            text: 'Sign in to DevStudio',
            fontSize: 19,
          }),
          createDesignComponent('input', baseX + 24, baseY + 144, z++, {
            width: 262,
            text: 'Work Email',
            subtext: 'alex@company.dev',
          }),
          createDesignComponent('input', baseX + 24, baseY + 216, z++, {
            width: 262,
            text: 'Password',
            subtext: '••••••••••••',
          }),
          createDesignComponent('toggle', baseX + 24, baseY + 292, z++, {
            width: 262,
            text: 'Enable Passkey MFA',
            checked: true,
          }),
          createDesignComponent('button', baseX + 24, baseY + 350, z++, {
            width: 262,
            height: 42,
            text: 'Sign In',
          }),
        ];
        onChangeElements([...elements, ...items], true);
        onSelectIds([items[0].id]);
      } else {
        const items: DesignElement[] = [
          createDesignComponent('desktop-frame', baseX, baseY, z++, {
            text: 'Analytics Console — 1440×900',
          }),
          createDesignComponent('navbar', baseX + 20, baseY + 34, z++, {
            text: 'MetricsHub',
            subtext: 'Dashboard   Reports   Alerts   API',
          }),
          createDesignComponent('card', baseX + 20, baseY + 100, z++, {
            width: 215,
            height: 120,
            text: '99.98% Uptime',
            subtext: 'Zero unplanned incidents over 30d.',
          }),
          createDesignComponent('card', baseX + 252, baseY + 100, z++, {
            width: 215,
            height: 120,
            text: '14.2ms P95',
            subtext: 'Edge gateway response latency.',
          }),
          createDesignComponent('card', baseX + 484, baseY + 100, z++, {
            width: 215,
            height: 120,
            text: '1,284 Active',
            subtext: 'Concurrent collaborative sessions.',
          }),
          createDesignComponent('chart', baseX + 20, baseY + 238, z++, {
            width: 680,
            height: 196,
            text: 'Request Throughput & Sync Velocity',
            subtext: '+18.4% week-over-week',
          }),
        ];
        onChangeElements([...elements, ...items], true);
        onSelectIds([items[0].id]);
      }
    },
    [elements, nextZIndex, onChangeElements, onSelectIds, pan, snap, zoom],
  );

  // Palette HTML5 drag start & drop onto canvas
  const handlePaletteDragStart = (
    e: ReactDragEvent<HTMLButtonElement>,
    kind: DesignComponentKind,
  ) => {
    e.dataTransfer.setData('application/devstudio-component', kind);
    e.dataTransfer.effectAllowed = 'copy';
  };

  const handleCanvasDragOver = (e: ReactDragEvent<HTMLDivElement>) => {
    if (e.dataTransfer.types.includes('application/devstudio-component')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    }
  };

  const handleCanvasDrop = (e: ReactDragEvent<HTMLDivElement>) => {
    const kind = e.dataTransfer.getData(
      'application/devstudio-component',
    ) as DesignComponentKind;
    if (!kind) return;
    e.preventDefault();
    const pos = clientToCanvas(e.clientX, e.clientY);
    handleAddComponent(kind, pos.x - 60, pos.y - 24);
  };

  // Pointer interactions on canvas background
  const handleViewportPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (editingId) setEditingId(null);

    const isPanGesture =
      tool === 'hand' || spacePressed || e.button === 1 || e.button === 2;

    if (isPanGesture) {
      e.currentTarget.setPointerCapture(e.pointerId);
      dragStateRef.current = {
        mode: 'pan',
        startClientX: e.clientX,
        startClientY: e.clientY,
        origPanX: pan.x,
        origPanY: pan.y,
      };
      return;
    }

    const canvasPos = clientToCanvas(e.clientX, e.clientY);

    if (tool === 'connector') {
      e.currentTarget.setPointerCapture(e.pointerId);
      const sx = snap(canvasPos.x);
      const sy = snap(canvasPos.y);
      const conn = createDesignComponent('connector', sx, sy, nextZIndex, {
        x2: sx + 12,
        y2: sy,
        width: 12,
        height: 12,
      });
      const next = [...elements, conn];
      onChangeElements(next, false);
      onSelectIds([conn.id]);
      dragStateRef.current = {
        mode: 'connector-draw',
        tempId: conn.id,
        startCanvasX: sx,
        startCanvasY: sy,
        snapshot: elements,
      };
      return;
    }

    // Marquee selection
    if (!e.shiftKey) {
      onSelectIds([]);
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      mode: 'marquee',
      startCanvasX: canvasPos.x,
      startCanvasY: canvasPos.y,
    };
    setMarquee({
      x1: canvasPos.x,
      y1: canvasPos.y,
      x2: canvasPos.x,
      y2: canvasPos.y,
    });
  };

  const handleElementPointerDown = (
    e: ReactPointerEvent<HTMLDivElement>,
    el: DesignElement,
  ) => {
    if (tool === 'hand' || spacePressed || e.button === 1) return;
    e.stopPropagation();

    if (editingId && editingId !== el.id) {
      setEditingId(null);
    }
    if (editingId === el.id) return;

    let nextSelected = selectedIds;
    if (e.shiftKey) {
      nextSelected = selectedIds.includes(el.id)
        ? selectedIds.filter((id) => id !== el.id)
        : [...selectedIds, el.id];
      onSelectIds(nextSelected);
    } else if (!selectedIds.includes(el.id)) {
      nextSelected = [el.id];
      onSelectIds(nextSelected);
    }

    if (el.locked) return;

    const canvasPos = clientToCanvas(e.clientX, e.clientY);
    const initialPositions: Record<
      string,
      { x: number; y: number; x2?: number; y2?: number }
    > = {};
    for (const item of elements) {
      if (nextSelected.includes(item.id) && !item.locked) {
        initialPositions[item.id] = { x: item.x, y: item.y, x2: item.x2, y2: item.y2 };
        if (item.kind === 'mobile-frame' || item.kind === 'desktop-frame' || item.kind === 'tablet-frame') {
          for (const child of elements) {
            if (child.id === item.id || child.locked || initialPositions[child.id]) continue;
            const cx = child.x + child.width / 2;
            const cy = child.y + child.height / 2;
            if (cx >= item.x && cx <= item.x + item.width && cy >= item.y && cy <= item.y + item.height) {
              initialPositions[child.id] = { x: child.x, y: child.y, x2: child.x2, y2: child.y2 };
            }
          }
        }
      }
    }

    viewportRef.current?.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      mode: 'move',
      startCanvasX: canvasPos.x,
      startCanvasY: canvasPos.y,
      initialPositions,
      snapshot: elements,
      moved: false,
    };
  };

  const handleResizePointerDown = (
    e: ReactPointerEvent<HTMLDivElement>,
    el: DesignElement,
    handle: ResizeHandle,
  ) => {
    e.stopPropagation();
    if (el.locked) return;
    const canvasPos = clientToCanvas(e.clientX, e.clientY);
    viewportRef.current?.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      mode: 'resize',
      elementId: el.id,
      handle,
      startCanvasX: canvasPos.x,
      startCanvasY: canvasPos.y,
      origX: el.x,
      origY: el.y,
      origW: el.width,
      origH: el.height,
      snapshot: elements,
      moved: false,
    };
  };

  const handleViewportPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const movePos = clientToCanvas(e.clientX, e.clientY);
    onCursorMove?.(movePos.x, movePos.y);
    const state = dragStateRef.current;
    if (!state) return;

    if (state.mode === 'pan') {
      const dx = e.clientX - state.startClientX;
      const dy = e.clientY - state.startClientY;
      setPan({ x: state.origPanX + dx, y: state.origPanY + dy });
      return;
    }

    const pos = clientToCanvas(e.clientX, e.clientY);

    if (state.mode === 'marquee') {
      setMarquee({
        x1: state.startCanvasX,
        y1: state.startCanvasY,
        x2: pos.x,
        y2: pos.y,
      });
      return;
    }

    if (state.mode === 'connector-draw') {
      const ex = snap(pos.x);
      const ey = snap(pos.y);
      const next = elements.map((el) =>
        el.id === state.tempId
          ? {
              ...el,
              x2: ex,
              y2: ey,
              width: Math.max(16, Math.abs(ex - el.x)),
              height: Math.max(16, Math.abs(ey - el.y)),
            }
          : el,
      );
      onChangeElements(next, false);
      return;
    }

    if (state.mode === 'move') {
      const dx = pos.x - state.startCanvasX;
      const dy = pos.y - state.startCanvasY;
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) state.moved = true;

      const next = elements.map((el) => {
        const init = state.initialPositions[el.id];
        if (!init) return el;
        const nx = snap(init.x + dx);
        const ny = snap(init.y + dy);
        const sdx = nx - init.x;
        const sdy = ny - init.y;
        return {
          ...el,
          x: nx,
          y: ny,
          x2: init.x2 !== undefined ? init.x2 + sdx : undefined,
          y2: init.y2 !== undefined ? init.y2 + sdy : undefined,
        };
      });
      onChangeElements(next, false);
      return;
    }

    if (state.mode === 'resize') {
      const dx = pos.x - state.startCanvasX;
      const dy = pos.y - state.startCanvasY;
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) state.moved = true;

      let nx = state.origX;
      let ny = state.origY;
      let nw = state.origW;
      let nh = state.origH;
      const minSize = 24;

      if (state.handle.includes('e')) {
        nw = Math.max(minSize, snap(state.origW + dx));
      }
      if (state.handle.includes('s')) {
        nh = Math.max(minSize, snap(state.origH + dy));
      }
      if (state.handle.includes('w')) {
        const right = state.origX + state.origW;
        const candidateX = snap(state.origX + dx);
        nx = Math.min(right - minSize, candidateX);
        nw = right - nx;
      }
      if (state.handle.includes('n')) {
        const bottom = state.origY + state.origH;
        const candidateY = snap(state.origY + dy);
        ny = Math.min(bottom - minSize, candidateY);
        nh = bottom - ny;
      }

      const resizedTarget = state.snapshot.find((s) => s.id === state.elementId);
      const isFrame = resizedTarget && (resizedTarget.kind === 'mobile-frame' || resizedTarget.kind === 'desktop-frame' || resizedTarget.kind === 'tablet-frame');
      const scaleX = state.origW > 0 ? nw / state.origW : 1;
      const scaleY = state.origH > 0 ? nh / state.origH : 1;
      const next = elements.map((el) => {
        if (el.id === state.elementId) {
          return { ...el, x: nx, y: ny, width: nw, height: nh };
        }
        if (isFrame && !el.locked) {
          const origChild = state.snapshot.find((s) => s.id === el.id);
          if (origChild) {
            const cx = origChild.x + origChild.width / 2;
            const cy = origChild.y + origChild.height / 2;
            if (cx >= state.origX && cx <= state.origX + state.origW && cy >= state.origY && cy <= state.origY + state.origH) {
              return {
                ...el,
                x: Math.round(nx + (origChild.x - state.origX) * scaleX),
                y: Math.round(ny + (origChild.y - state.origY) * scaleY),
                width: Math.max(12, Math.round(origChild.width * scaleX)),
                height: Math.max(12, Math.round(origChild.height * scaleY)),
              };
            }
          }
        }
        return el;
      });
      onChangeElements(next, false);
    }
  };

  const handleViewportPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const state = dragStateRef.current;
    if (!state) return;
    dragStateRef.current = null;
    if (viewportRef.current?.hasPointerCapture(e.pointerId)) {
      viewportRef.current.releasePointerCapture(e.pointerId);
    }

    if (state.mode === 'marquee' && marquee) {
      const minX = Math.min(marquee.x1, marquee.x2);
      const maxX = Math.max(marquee.x1, marquee.x2);
      const minY = Math.min(marquee.y1, marquee.y2);
      const maxY = Math.max(marquee.y1, marquee.y2);
      if (maxX - minX > 6 || maxY - minY > 6) {
        const hits = elements
          .filter((el) => {
            const ex2 = el.kind === 'connector' ? (el.x2 ?? el.x) : el.x + el.width;
            const ey2 = el.kind === 'connector' ? (el.y2 ?? el.y) : el.y + el.height;
            return el.x < maxX && ex2 > minX && el.y < maxY && ey2 > minY;
          })
          .map((el) => el.id);
        onSelectIds(hits);
      }
      setMarquee(null);
      return;
    }

    if (state.mode === 'connector-draw') {
      // Commit connector to undo stack
      onChangeElements(elements, true, );
      setTool('select');
      return;
    }

    if ((state.mode === 'move' || state.mode === 'resize') && state.moved) {
      // Push prior snapshot onto undo stack cleanly
      onChangeElements(elements, true);
    }
  };

  const handleTextCommit = (id: string, text: string, subtext?: string) => {
    const next = elements.map((el) =>
      el.id === id ? { ...el, text, subtext: subtext ?? el.subtext } : el,
    );
    onChangeElements(next, true);
  };

  const sortedElements = useMemo(
    () => [...elements].sort((a, b) => a.zIndex - b.zIndex),
    [elements],
  );

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      {/* Left Component Palette Toolbar */}
      <aside className="flex w-56 shrink-0 flex-col border-r border-[#212430] bg-[#0F1117]">
        {/* Mode tools */}
        <div className="border-b border-[#1E222E] p-2.5">
          <p className="mb-2 px-1 text-[10px] font-semibold tracking-wider text-[#6A7288] uppercase">
            Canvas Tools
          </p>
          <div className="grid grid-cols-3 gap-1">
            <button
              type="button"
              onClick={() => setTool('select')}
              title="Select & Move (V)"
              className={cn(
                'flex flex-col items-center gap-1 rounded-lg border py-1.5 text-[10px] font-medium transition-colors',
                tool === 'select'
                  ? 'border-indigo-500/60 bg-indigo-500/15 text-indigo-200'
                  : 'border-[#222634] bg-[#141720] text-[#959CB0] hover:text-white',
              )}
            >
              <MousePointer2 className="h-3.5 w-3.5" />
              <span>Select</span>
            </button>
            <button
              type="button"
              onClick={() => setTool('hand')}
              title="Pan Canvas (H or Space+Drag)"
              className={cn(
                'flex flex-col items-center gap-1 rounded-lg border py-1.5 text-[10px] font-medium transition-colors',
                tool === 'hand'
                  ? 'border-indigo-500/60 bg-indigo-500/15 text-indigo-200'
                  : 'border-[#222634] bg-[#141720] text-[#959CB0] hover:text-white',
              )}
            >
              <Hand className="h-3.5 w-3.5" />
              <span>Pan</span>
            </button>
            <button
              type="button"
              onClick={() => setTool('connector')}
              title="Flow Connector (C)"
              className={cn(
                'flex flex-col items-center gap-1 rounded-lg border py-1.5 text-[10px] font-medium transition-colors',
                tool === 'connector'
                  ? 'border-indigo-500/60 bg-indigo-500/15 text-indigo-200'
                  : 'border-[#222634] bg-[#141720] text-[#959CB0] hover:text-white',
              )}
            >
              <ArrowRight className="h-3.5 w-3.5" />
              <span>Arrow</span>
            </button>
          </div>
        </div>

        {/* Scrollable palette */}
        <div className="flex-1 space-y-4 overflow-y-auto p-2.5">
          <div>
            <p className="mb-1.5 px-1 text-[10px] font-semibold tracking-wider text-[#6A7288] uppercase">
              Device Frames
            </p>
            <div className="space-y-1">
              {PALETTE_ITEMS.filter((i) => i.category === 'frames').map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.kind}
                    type="button"
                    draggable
                    onDragStart={(e) => handlePaletteDragStart(e, item.kind)}
                    onClick={() => handleAddComponent(item.kind)}
                    className="group flex w-full items-center justify-between rounded-lg border border-[#222634] bg-[#131620] px-2.5 py-2 text-left text-xs text-[#CBD2E1] transition-colors hover:border-indigo-500/40 hover:bg-[#191D2B] hover:text-white"
                  >
                    <span className="flex items-center gap-2">
                      <Icon className="h-3.5 w-3.5 text-sky-400" />
                      <span>{item.label}</span>
                    </span>
                    <Plus className="h-3 w-3 text-[#656D82] group-hover:text-indigo-300" />
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="mb-1.5 px-1 text-[10px] font-semibold tracking-wider text-[#6A7288] uppercase">
              UI Components (Drag / Click)
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {PALETTE_ITEMS.filter((i) => i.category === 'components').map(
                (item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.kind}
                      type="button"
                      draggable
                      onDragStart={(e) => handlePaletteDragStart(e, item.kind)}
                      onClick={() => handleAddComponent(item.kind)}
                      className="flex flex-col items-start gap-1.5 rounded-lg border border-[#222634] bg-[#131620] p-2 text-left transition-colors hover:border-indigo-500/40 hover:bg-[#191D2B]"
                    >
                      <Icon className="h-3.5 w-3.5 text-indigo-400" />
                      <span className="text-[11px] font-medium text-[#D5DAE6]">
                        {item.label}
                      </span>
                    </button>
                  );
                },
              )}
            </div>
          </div>

          <div>
            <p className="mb-1.5 px-1 text-[10px] font-semibold tracking-wider text-[#6A7288] uppercase">
              Wireframe Presets
            </p>
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => handleDropPreset('auth-mobile')}
                className="flex w-full items-center gap-2 rounded-lg border border-[#262B3D] bg-[#151926] px-2.5 py-2 text-left text-[11px] font-medium text-[#D5DAE6] hover:border-indigo-500/45 hover:bg-indigo-500/10"
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                <span>Mobile Auth Flow</span>
              </button>
              <button
                type="button"
                onClick={() => handleDropPreset('analytics-web')}
                className="flex w-full items-center gap-2 rounded-lg border border-[#262B3D] bg-[#151926] px-2.5 py-2 text-left text-[11px] font-medium text-[#D5DAE6] hover:border-indigo-500/45 hover:bg-indigo-500/10"
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-sky-300" />
                <span>SaaS Web Shell</span>
              </button>
            </div>
          </div>
        </div>

        {/* Canvas Options Footer */}
        <div className="space-y-1.5 border-t border-[#1E222E] p-2.5">
          <label className="flex cursor-pointer items-center justify-between rounded-md px-1.5 py-1 text-[11px] text-[#9CA3B8] hover:bg-[#161923]">
            <span>Snap to 8px Grid</span>
            <input
              type="checkbox"
              checked={snapToGrid}
              onChange={(e) => setSnapToGrid(e.target.checked)}
              className="accent-indigo-500"
            />
          </label>
          <button
            type="button"
            onClick={onToggleCursors}
            className="flex w-full items-center justify-between rounded-md border border-[#232736] bg-[#141720] px-2 py-1.5 text-[11px] text-[#CBD2E1] hover:bg-[#1B1F2B]"
          >
            <span className="flex items-center gap-1.5">
              <Users className="h-3 w-3 text-indigo-400" />
              <span>Live Cursors</span>
            </span>
            <span
              className={cn(
                'rounded px-1.5 py-0.5 text-[9px] font-semibold',
                showCursors
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : 'bg-slate-700/40 text-slate-400',
              )}
            >
              {showCursors ? 'ON' : 'OFF'}
            </span>
          </button>
          <button
            type="button"
            onClick={onSimulateCollaboratorEdit}
            title="Test conflict-free merge & personal undo preservation"
            className="w-full rounded-md border border-[#272C3D] bg-[#161A25] px-2 py-1.5 text-[11px] font-medium text-indigo-300 transition-colors hover:border-indigo-500/40 hover:bg-indigo-500/10"
          >
            + Simulate Peer Edit
          </button>
        </div>
      </aside>

      {/* Central Interactive Canvas */}
      <div
        ref={viewportRef}
        onDragOver={handleCanvasDragOver}
        onDrop={handleCanvasDrop}
        onPointerDown={handleViewportPointerDown}
        onPointerMove={handleViewportPointerMove}
        onPointerUp={handleViewportPointerUp}
        onWheel={(e) => {
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            const delta = e.deltaY > 0 ? -0.08 : 0.08;
            onZoomChange(
              Math.min(2, Math.max(0.25, Math.round((zoom + delta) * 100) / 100)),
            );
          } else {
            setPan((prev) => ({
              x: prev.x - e.deltaX,
              y: prev.y - e.deltaY,
            }));
          }
        }}
        className={cn(
          'relative flex-1 overflow-hidden bg-[#090B10] touch-none',
          tool === 'hand' || spacePressed
            ? 'cursor-grab active:cursor-grabbing'
            : tool === 'connector'
              ? 'cursor-crosshair'
              : 'cursor-default',
        )}
        style={{
          backgroundImage:
            'radial-gradient(#232738 1px, transparent 1px)',
          backgroundSize: `${20 * zoom}px ${20 * zoom}px`,
          backgroundPosition: `${pan.x}px ${pan.y}px`,
        }}
      >
        {/* Helper pill */}
        <div className="pointer-events-none absolute top-3 left-3 z-20 flex items-center gap-2 rounded-lg border border-[#232736] bg-[#11141C]/90 px-2.5 py-1 text-[11px] text-[#8E96AB] backdrop-blur-xs">
          <span>Double-click to edit text</span>
          <span className="text-[#3C4257]">•</span>
          <span>Space+Drag to pan</span>
          <span className="text-[#3C4257]">•</span>
          <span>Ctrl+Wheel to zoom</span>
        </div>

        {/* Transformed Canvas Stage */}
        <div
          className="absolute top-0 left-0 origin-top-left will-change-transform"
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
          }}
        >
          {sortedElements.map((el) => {
            const isSelected = selectedIds.includes(el.id);
            const isConnector = el.kind === 'connector';

            return (
              <div
                key={el.id}
                onPointerDown={(e) => handleElementPointerDown(e, el)}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  if (!el.locked) setEditingId(el.id);
                }}
                style={{
                  position: 'absolute',
                  left: el.x,
                  top: el.y,
                  width: isConnector ? undefined : el.width,
                  height: isConnector ? undefined : el.height,
                  zIndex: el.zIndex,
                }}
                className={cn(
                  'group',
                  isSelected &&
                    !isConnector &&
                    'ring-2 ring-indigo-500 ring-offset-1 ring-offset-[#090B10]',
                )}
              >
                <DesignElementRenderer
                  element={el}
                  isSelected={isSelected}
                  isEditing={editingId === el.id}
                  onTextCommit={handleTextCommit}
                  onStopEditing={() => setEditingId(null)}
                />

                {/* 8-point Resize Handles */}
                {isSelected && !isConnector && !el.locked && editingId !== el.id && (
                  <>
                    {(
                      [
                        { h: 'nw', cls: '-top-1.5 -left-1.5 cursor-nwse-resize' },
                        { h: 'ne', cls: '-top-1.5 -right-1.5 cursor-nesw-resize' },
                        { h: 'sw', cls: '-bottom-1.5 -left-1.5 cursor-nesw-resize' },
                        { h: 'se', cls: '-bottom-1.5 -right-1.5 cursor-nwse-resize' },
                        { h: 'n', cls: '-top-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize' },
                        { h: 's', cls: '-bottom-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize' },
                        { h: 'w', cls: 'top-1/2 -left-1.5 -translate-y-1/2 cursor-ew-resize' },
                        { h: 'e', cls: 'top-1/2 -right-1.5 -translate-y-1/2 cursor-ew-resize' },
                      ] as Array<{ h: ResizeHandle; cls: string }>
                    ).map(({ h, cls }) => (
                      <div
                        key={h}
                        onPointerDown={(e) => handleResizePointerDown(e, el, h)}
                        className={cn(
                          'absolute z-30 h-3 w-3 rounded-xs border border-indigo-400 bg-[#0F1118] shadow-xs',
                          cls,
                        )}
                      />
                    ))}
                  </>
                )}
              </div>
            );
          })}

          {/* Marquee Box */}
          {marquee && (
            <div
              className="pointer-events-none absolute border border-indigo-400 bg-indigo-500/15"
              style={{
                left: Math.min(marquee.x1, marquee.x2),
                top: Math.min(marquee.y1, marquee.y2),
                width: Math.abs(marquee.x2 - marquee.x1),
                height: Math.abs(marquee.y2 - marquee.y1),
                zIndex: 999,
              }}
            />
          )}

          {/* Simulated Live Collaborator Cursors */}
          {remoteCursors.map((cursor) => (
            <div
              key={cursor.id}
              className="pointer-events-none absolute z-[1000] transition-all duration-1000 ease-out"
              style={{
                transform: `translate3d(${cursor.x}px, ${cursor.y}px, 0)`,
              }}
            >
              <svg width="16" height="18" viewBox="0 0 16 18" fill="none">
                <path
                  d="M1 1L14 8.5L7.5 10.2L5.2 16.5L1 1Z"
                  fill={cursor.color}
                  stroke="#090B10"
                  strokeWidth="1.2"
                />
              </svg>
              <span
                style={{ backgroundColor: cursor.color }}
                className="ml-3 -mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold text-white shadow-md"
              >
                {cursor.name}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
