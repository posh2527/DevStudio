import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Boxes,
  ChevronDown,
  Copy,
  Download,
  Heading1,
  Image as ImageIcon,
  LayoutTemplate,
  ListChecks,
  Maximize2,
  Palette,
  Play,
  Plus,
  Square,
  Tag,
  Trash2,
  TrendingUp,
  Type,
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
import {
  ARCHITECTURE_PRESETS,
  createBlankSlide,
  createSlideElement,
  SLIDE_HEIGHT,
  SLIDE_THEMES,
  SLIDE_WIDTH,
  uid,
} from '../../services/studioStorage';
import type {
  DesignElement,
  PresentationSlide,
  SlideElement,
  SlideElementKind,
  SlideThemeId,
} from '../../types/studio';
import { cn } from '../../utils/format';
import { exportSlidesToPptx } from '../../utils/pptxExport';
import { SlideElementRenderer } from './SlideElementRenderer';

type ResizeHandle = 'nw' | 'ne' | 'sw' | 'se' | 'n' | 's' | 'e' | 'w';

interface PresentationStudioProps {
  projectName: string;
  slides: PresentationSlide[];
  activeSlideIndex: number;
  onSelectSlideIndex: (index: number) => void;
  selectedElementIds: string[];
  onSelectElementIds: (ids: string[]) => void;
  onChangeSlides: (next: PresentationSlide[], recordHistory?: boolean) => void;
  designElements: DesignElement[];
  zoom: number;
  onZoomChange: (zoom: number) => void;
  fitTrigger: number;
  onStartPresent: () => void;
  onExportSuccess: () => void;
}

export function PresentationStudio({
  projectName,
  slides,
  activeSlideIndex,
  onSelectSlideIndex,
  selectedElementIds,
  onSelectElementIds,
  onChangeSlides,
  designElements,
  zoom,
  onZoomChange,
  fitTrigger,
  onStartPresent,
  onExportSuccess,
}: PresentationStudioProps) {
  const stageViewportRef = useRef<HTMLDivElement>(null);
  const reuseMenuRef = useRef<HTMLDivElement>(null);
  const themeMenuRef = useRef<HTMLDivElement>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [reuseOpen, setReuseOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const [draggedSlideIdx, setDraggedSlideIdx] = useState<number | null>(null);

  const safeIndex = Math.min(
    Math.max(0, activeSlideIndex),
    Math.max(0, slides.length - 1),
  );
  const activeSlide = slides[safeIndex];

  const designFrames = useMemo(
    () =>
      designElements.filter(
        (el) =>
          el.kind === 'desktop-frame' ||
          el.kind === 'mobile-frame' ||
          el.kind === 'tablet-frame',
      ),
    [designElements],
  );

  // Close popovers on outside click
  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (reuseMenuRef.current && !reuseMenuRef.current.contains(e.target as Node)) {
        setReuseOpen(false);
      }
      if (themeMenuRef.current && !themeMenuRef.current.contains(e.target as Node)) {
        setThemeOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  // Auto-fit 16:9 slide stage cleanly
  const fitSlideToViewport = useCallback(() => {
    const vp = stageViewportRef.current;
    if (!vp) return;
    const rect = vp.getBoundingClientRect();
    const padX = 56;
    const padY = 44;
    const fitZoom = Math.min(
      1.15,
      Math.max(
        0.35,
        Math.min(
          (rect.width - padX) / SLIDE_WIDTH,
          (rect.height - padY) / SLIDE_HEIGHT,
        ),
      ),
    );
    onZoomChange(Math.round(fitZoom * 100) / 100);
  }, [onZoomChange]);

  useEffect(() => {
    fitSlideToViewport();
  }, [fitTrigger, fitSlideToViewport]);

  // Drag / Resize state for slide elements
  const dragStateRef = useRef<
    | {
        mode: 'move';
        startCanvasX: number;
        startCanvasY: number;
        initialPositions: Record<
          string,
          { x: number; y: number; x2?: number; y2?: number }
        >;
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
        moved: boolean;
      }
    | null
  >(null);

  const stageRef = useRef<HTMLDivElement>(null);

  const clientToSlide = useCallback(
    (clientX: number, clientY: number) => {
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      return {
        x: (clientX - rect.left) / zoom,
        y: (clientY - rect.top) / zoom,
      };
    },
    [zoom],
  );

  const updateActiveSlide = useCallback(
    (
      updater: (slide: PresentationSlide) => PresentationSlide,
      recordHistory = true,
    ) => {
      if (!activeSlide) return;
      const next = slides.map((s, idx) =>
        idx === safeIndex ? updater(s) : s,
      );
      onChangeSlides(next, recordHistory);
    },
    [activeSlide, onChangeSlides, safeIndex, slides],
  );

  const handleAddElement = (
    kind: SlideElementKind,
    overrides?: Partial<SlideElement>,
  ) => {
    if (!activeSlide) return;
    const maxZ = activeSlide.elements.reduce(
      (max, el) => Math.max(max, el.zIndex),
      0,
    );
    const offset = (activeSlide.elements.length % 5) * 18;
    const el = createSlideElement(
      kind,
      84 + offset,
      110 + offset,
      maxZ + 1,
      activeSlide.theme,
      overrides,
    );
    updateActiveSlide(
      (s) => ({ ...s, elements: [...s.elements, el] }),
      true,
    );
    onSelectElementIds([el.id]);
    setReuseOpen(false);
  };

  const handleAddSlide = () => {
    const newSlide = createBlankSlide(
      slides.length + 1,
      activeSlide?.theme ?? 'midnight',
    );
    const insertAt = safeIndex + 1;
    const next = [
      ...slides.slice(0, insertAt),
      newSlide,
      ...slides.slice(insertAt),
    ];
    onChangeSlides(next, true);
    onSelectSlideIndex(insertAt);
    onSelectElementIds([]);
  };

  const handleDuplicateSlide = (idx: number) => {
    const src = slides[idx];
    if (!src) return;
    const clone: PresentationSlide = {
      ...structuredClone(src),
      id: uid('slide'),
      title: `${src.title} (Copy)`,
      elements: src.elements.map((el) => ({ ...el, id: uid('sl-el') })),
    };
    const next = [...slides.slice(0, idx + 1), clone, ...slides.slice(idx + 1)];
    onChangeSlides(next, true);
    onSelectSlideIndex(idx + 1);
    onSelectElementIds([]);
  };

  const handleDeleteSlide = (idx: number) => {
    if (slides.length <= 1) return;
    const next = slides.filter((_, i) => i !== idx);
    onChangeSlides(next, true);
    onSelectSlideIndex(Math.min(idx, next.length - 1));
    onSelectElementIds([]);
  };

  const handleMoveSlide = (fromIdx: number, toIdx: number) => {
    if (
      toIdx < 0 ||
      toIdx >= slides.length ||
      fromIdx === toIdx
    ) {
      return;
    }
    const copy = [...slides];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    onChangeSlides(copy, true);
    onSelectSlideIndex(toIdx);
  };

  const handleSlideDropReorder = (
    e: ReactDragEvent<HTMLDivElement>,
    targetIdx: number,
  ) => {
    e.preventDefault();
    if (draggedSlideIdx === null || draggedSlideIdx === targetIdx) return;
    handleMoveSlide(draggedSlideIdx, targetIdx);
    setDraggedSlideIdx(null);
  };

  const handleElementPointerDown = (
    e: ReactPointerEvent<HTMLDivElement>,
    el: SlideElement,
  ) => {
    e.stopPropagation();
    if (editingId && editingId !== el.id) setEditingId(null);
    if (editingId === el.id) return;

    let nextSelected = selectedElementIds;
    if (e.shiftKey) {
      nextSelected = selectedElementIds.includes(el.id)
        ? selectedElementIds.filter((id) => id !== el.id)
        : [...selectedElementIds, el.id];
      onSelectElementIds(nextSelected);
    } else if (!selectedElementIds.includes(el.id)) {
      nextSelected = [el.id];
      onSelectElementIds(nextSelected);
    }

    if (el.locked || !activeSlide) return;

    const pos = clientToSlide(e.clientX, e.clientY);
    const initialPositions: Record<
      string,
      { x: number; y: number; x2?: number; y2?: number }
    > = {};
    for (const item of activeSlide.elements) {
      if (nextSelected.includes(item.id) && !item.locked) {
        initialPositions[item.id] = {
          x: item.x,
          y: item.y,
          x2: item.x2,
          y2: item.y2,
        };
      }
    }

    stageRef.current?.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      mode: 'move',
      startCanvasX: pos.x,
      startCanvasY: pos.y,
      initialPositions,
      moved: false,
    };
  };

  const handleResizePointerDown = (
    e: ReactPointerEvent<HTMLDivElement>,
    el: SlideElement,
    handle: ResizeHandle,
  ) => {
    e.stopPropagation();
    if (el.locked) return;
    const pos = clientToSlide(e.clientX, e.clientY);
    stageRef.current?.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      mode: 'resize',
      elementId: el.id,
      handle,
      startCanvasX: pos.x,
      startCanvasY: pos.y,
      origX: el.x,
      origY: el.y,
      origW: el.width,
      origH: el.height,
      moved: false,
    };
  };

  const handleStagePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const state = dragStateRef.current;
    if (!state || !activeSlide) return;
    const pos = clientToSlide(e.clientX, e.clientY);

    if (state.mode === 'move') {
      const dx = Math.round(pos.x - state.startCanvasX);
      const dy = Math.round(pos.y - state.startCanvasY);
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) state.moved = true;

      updateActiveSlide(
        (s) => ({
          ...s,
          elements: s.elements.map((el) => {
            const init = state.initialPositions[el.id];
            if (!init) return el;
            return {
              ...el,
              x: Math.round(init.x + dx),
              y: Math.round(init.y + dy),
              x2: init.x2 !== undefined ? Math.round(init.x2 + dx) : undefined,
              y2: init.y2 !== undefined ? Math.round(init.y2 + dy) : undefined,
            };
          }),
        }),
        false,
      );
      return;
    }

    if (state.mode === 'resize') {
      const dx = Math.round(pos.x - state.startCanvasX);
      const dy = Math.round(pos.y - state.startCanvasY);
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) state.moved = true;

      let nx = state.origX;
      let ny = state.origY;
      let nw = state.origW;
      let nh = state.origH;
      const minSize = 24;

      if (state.handle.includes('e')) nw = Math.max(minSize, state.origW + dx);
      if (state.handle.includes('s')) nh = Math.max(minSize, state.origH + dy);
      if (state.handle.includes('w')) {
        const right = state.origX + state.origW;
        nx = Math.min(right - minSize, state.origX + dx);
        nw = right - nx;
      }
      if (state.handle.includes('n')) {
        const bottom = state.origY + state.origH;
        ny = Math.min(bottom - minSize, state.origY + dy);
        nh = bottom - ny;
      }

      updateActiveSlide(
        (s) => ({
          ...s,
          elements: s.elements.map((el) =>
            el.id === state.elementId
              ? { ...el, x: nx, y: ny, width: nw, height: nh }
              : el,
          ),
        }),
        false,
      );
    }
  };

  const handleStagePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const state = dragStateRef.current;
    if (!state) return;
    dragStateRef.current = null;
    if (stageRef.current?.hasPointerCapture(e.pointerId)) {
      stageRef.current.releasePointerCapture(e.pointerId);
    }
    if (state.moved) {
      onChangeSlides(slides, true);
    }
  };

  const handleTextCommit = (id: string, text: string, subtext?: string) => {
    updateActiveSlide(
      (s) => ({
        ...s,
        elements: s.elements.map((el) =>
          el.id === id ? { ...el, text, subtext: subtext ?? el.subtext } : el,
        ),
      }),
      true,
    );
  };

  const handleExportPptx = () => {
    exportSlidesToPptx(projectName, slides, designElements);
    onExportSuccess();
  };

  if (!activeSlide) return null;

  const activeTheme = SLIDE_THEMES[activeSlide.theme] ?? SLIDE_THEMES.midnight;
  const sortedElements = [...activeSlide.elements].sort(
    (a, b) => a.zIndex - b.zIndex,
  );

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      {/* Left Slide Filmstrip Sorter */}
      <aside className="flex w-56 shrink-0 flex-col border-r border-[#212430] bg-[#0F1117]">
        <div className="flex items-center justify-between border-b border-[#1E222E] px-3 py-2.5">
          <div>
            <p className="text-xs font-semibold text-[#F1F3F9]">Slides</p>
            <p className="text-[10px] text-[#7D859B]">
              16:9 Deck • {slides.length}{' '}
              {slides.length === 1 ? 'slide' : 'slides'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleAddSlide}
            className="inline-flex h-7 items-center gap-1 rounded-md bg-indigo-600 px-2 text-[11px] font-medium text-white hover:bg-indigo-500"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New</span>
          </button>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-2.5">
          {slides.map((slide, idx) => {
            const isActive = idx === safeIndex;
            const thumbTheme = SLIDE_THEMES[slide.theme] ?? SLIDE_THEMES.midnight;
            return (
              <div
                key={slide.id}
                draggable
                onDragStart={() => setDraggedSlideIdx(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => handleSlideDropReorder(e, idx)}
                onClick={() => {
                  onSelectSlideIndex(idx);
                  onSelectElementIds([]);
                  setEditingId(null);
                }}
                className={cn(
                  'group cursor-pointer rounded-lg border p-1.5 transition-all',
                  isActive
                    ? 'border-indigo-500 bg-indigo-500/10'
                    : 'border-[#232735] bg-[#131620] hover:border-[#343A4E]',
                )}
              >
                <div className="mb-1.5 flex items-center justify-between px-0.5">
                  <span className="flex items-center gap-1.5 truncate text-[11px] font-medium text-[#CBD2E1]">
                    <span className="font-mono text-[10px] text-[#7A8299]">
                      {idx + 1}.
                    </span>
                    <span className="truncate">{slide.title}</span>
                  </span>
                  <div className="flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMoveSlide(idx, idx - 1);
                      }}
                      title="Move Up"
                      className="rounded p-0.5 text-[#8A92A8] hover:bg-white/10 hover:text-white disabled:opacity-30"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === slides.length - 1}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMoveSlide(idx, idx + 1);
                      }}
                      title="Move Down"
                      className="rounded p-0.5 text-[#8A92A8] hover:bg-white/10 hover:text-white disabled:opacity-30"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDuplicateSlide(idx);
                      }}
                      title="Duplicate Slide"
                      className="rounded p-0.5 text-[#8A92A8] hover:bg-white/10 hover:text-white"
                    >
                      <Copy className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={slides.length <= 1}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteSlide(idx);
                      }}
                      title="Delete Slide"
                      className="rounded p-0.5 text-[#8A92A8] hover:bg-rose-500/20 hover:text-rose-300 disabled:opacity-30"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                {/* Live Scaled 16:9 Thumbnail */}
                <div
                  className="relative aspect-video w-full overflow-hidden rounded border border-white/10"
                  style={{ backgroundColor: thumbTheme.bg }}
                >
                  <div
                    className="pointer-events-none origin-top-left"
                    style={{
                      width: SLIDE_WIDTH,
                      height: SLIDE_HEIGHT,
                      transform: 'scale(0.19)',
                    }}
                  >
                    {[...slide.elements]
                      .sort((a, b) => a.zIndex - b.zIndex)
                      .map((el) => (
                        <div
                          key={el.id}
                          style={{
                            position: 'absolute',
                            left: el.x,
                            top: el.y,
                            width: el.kind === 'connector' ? undefined : el.width,
                            height: el.kind === 'connector' ? undefined : el.height,
                          }}
                        >
                          <SlideElementRenderer
                            element={el}
                            designElements={designElements}
                            isSelected={false}
                            isEditing={false}
                            readOnly
                          />
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </aside>

      {/* Main Slide Workspace */}
      <div className="flex min-w-0 flex-1 flex-col bg-[#090B10]">
        {/* Insert & Presentation Action Ribbon */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#212430] bg-[#101219] px-3 py-2">
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                { kind: 'heading', label: 'Heading', icon: Heading1 },
                { kind: 'text', label: 'Text', icon: Type },
                { kind: 'bullets', label: 'Bullets', icon: ListChecks },
                { kind: 'shape', label: 'Card', icon: Square },
                { kind: 'metric', label: 'Metric', icon: TrendingUp },
                { kind: 'badge', label: 'Badge', icon: Tag },
                { kind: 'image', label: 'Image', icon: ImageIcon },
                { kind: 'connector', label: 'Arrow', icon: ArrowRight },
              ] as Array<{
                kind: SlideElementKind;
                label: string;
                icon: typeof Type;
              }>
            ).map((btn) => {
              const Icon = btn.icon;
              return (
                <button
                  key={btn.kind}
                  type="button"
                  onClick={() => handleAddElement(btn.kind)}
                  className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[#242836] bg-[#151822] px-2 text-[11px] font-medium text-[#CBD2E1] transition-colors hover:border-indigo-500/45 hover:bg-[#1B2030] hover:text-white"
                >
                  <Icon className="h-3.5 w-3.5 text-indigo-400" />
                  <span className="hidden xl:inline">{btn.label}</span>
                </button>
              );
            })}

            <div className="mx-1 h-4 w-px bg-[#242836]" />

            {/* Reuse Existing UI Designs & Architecture Diagrams */}
            <div className="relative" ref={reuseMenuRef}>
              <button
                type="button"
                onClick={() => setReuseOpen((v) => !v)}
                className="inline-flex h-7 items-center gap-1.5 rounded-md border border-sky-500/35 bg-sky-500/10 px-2.5 text-[11px] font-medium text-sky-200 transition-colors hover:bg-sky-500/20"
              >
                <Boxes className="h-3.5 w-3.5" />
                <span>Reuse Designs & Diagrams</span>
                <ChevronDown className="h-3 w-3" />
              </button>

              {reuseOpen && (
                <div className="absolute left-0 z-40 mt-1.5 w-72 rounded-xl border border-[#2A2F40] bg-[#151823] p-2 shadow-2xl shadow-black/70">
                  <p className="px-2 py-1 text-[10px] font-semibold tracking-wider text-sky-300 uppercase">
                    UI Design Studio Frames ({designFrames.length})
                  </p>
                  <div className="space-y-1">
                    {designFrames.length === 0 ? (
                      <p className="px-2 py-1.5 text-[11px] text-[#7E869C]">
                        Add a Desktop or Mobile frame in UI Design to embed it here.
                      </p>
                    ) : (
                      designFrames.map((frame) => (
                        <button
                          key={frame.id}
                          type="button"
                          onClick={() =>
                            handleAddElement('design-embed', {
                              text: frame.text || frame.name,
                              subtext: 'Linked from UI Design Studio',
                              embedRef: {
                                source: 'design',
                                frameId: frame.id,
                                label: frame.text || frame.name,
                              },
                            })
                          }
                          className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-[#E2E6F0] hover:bg-[#1F2434]"
                        >
                          <LayoutTemplate className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                          <span className="truncate">{frame.text || frame.name}</span>
                        </button>
                      ))
                    )}
                  </div>

                  <div className="my-2 border-t border-[#232736]" />

                  <p className="px-2 py-1 text-[10px] font-semibold tracking-wider text-indigo-300 uppercase">
                    Architecture Diagrams
                  </p>
                  <div className="space-y-1">
                    {ARCHITECTURE_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          handleAddElement('arch-embed', {
                            text: preset.title,
                            subtext: preset.subtitle,
                            embedRef: {
                              source: 'architecture',
                              presetId: preset.id,
                              label: preset.title,
                            },
                          })
                        }
                        className="flex w-full flex-col rounded-lg px-2 py-1.5 text-left hover:bg-[#1F2434]"
                      >
                        <span className="flex items-center gap-2 text-xs font-medium text-[#E2E6F0]">
                          <Boxes className="h-3.5 w-3.5 shrink-0 text-indigo-400" />
                          <span className="truncate">{preset.title}</span>
                        </span>
                        <span className="pl-5.5 text-[10px] text-[#838B9F]">
                          {preset.subtitle}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Slide Theme Switcher */}
            <div className="relative" ref={themeMenuRef}>
              <button
                type="button"
                onClick={() => setThemeOpen((v) => !v)}
                className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[#242836] bg-[#151822] px-2.5 text-[11px] font-medium text-[#CBD2E1] hover:bg-[#1B2030]"
              >
                <Palette className="h-3.5 w-3.5 text-violet-400" />
                <span>Theme</span>
              </button>

              {themeOpen && (
                <div className="absolute left-0 z-40 mt-1.5 w-48 rounded-xl border border-[#2A2F40] bg-[#151823] p-1.5 shadow-2xl shadow-black/70">
                  {(Object.keys(SLIDE_THEMES) as SlideThemeId[]).map((tid) => {
                    const t = SLIDE_THEMES[tid];
                    return (
                      <button
                        key={tid}
                        type="button"
                        onClick={() => {
                          updateActiveSlide((s) => ({ ...s, theme: tid }), true);
                          setThemeOpen(false);
                        }}
                        className={cn(
                          'flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs hover:bg-[#202536]',
                          activeSlide.theme === tid
                            ? 'bg-indigo-500/15 text-indigo-200'
                            : 'text-[#CBD2E1]',
                        )}
                      >
                        <span
                          className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/20"
                          style={{ backgroundColor: t.bg }}
                        />
                        <span>{t.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right: Present + Export PowerPoint */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fitSlideToViewport}
              title="Fit slide to viewport"
              className="inline-flex h-7 items-center gap-1 rounded-md border border-[#262A38] bg-[#151822] px-2 text-[11px] font-medium text-[#CBD2E1] hover:bg-[#1C202E]"
            >
              <Maximize2 className="h-3 w-3" />
              <span className="hidden sm:inline">Fit</span>
            </button>
            <button
              type="button"
              onClick={handleExportPptx}
              className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[#2C3246] bg-[#171B28] px-2.5 text-[11px] font-medium text-[#E5E8F0] transition-colors hover:border-indigo-500/50 hover:bg-[#1E2334]"
            >
              <Download className="h-3.5 w-3.5 text-emerald-400" />
              <span>Export .pptx</span>
            </button>
            <button
              type="button"
              onClick={onStartPresent}
              className="inline-flex h-7 items-center gap-1.5 rounded-md bg-indigo-600 px-3 text-[11px] font-semibold text-white shadow-sm shadow-indigo-950/50 transition-colors hover:bg-indigo-500"
            >
              <Play className="h-3 w-3 fill-current" />
              <span>Present</span>
            </button>
          </div>
        </div>

        {/* 16:9 Interactive Slide Stage */}
        <div
          ref={stageViewportRef}
          onClick={() => {
            onSelectElementIds([]);
            setEditingId(null);
          }}
          className="relative flex flex-1 items-center justify-center overflow-auto bg-[#08090E] p-6"
          style={{
            backgroundImage: 'radial-gradient(#1D2130 1px, transparent 1px)',
            backgroundSize: '20px 20px',
          }}
        >
          {/* Scaled Wrapper */}
          <div
            style={{
              width: SLIDE_WIDTH * zoom,
              height: SLIDE_HEIGHT * zoom,
            }}
            className="relative shrink-0"
          >
            <div
              ref={stageRef}
              onPointerMove={handleStagePointerMove}
              onPointerUp={handleStagePointerUp}
              onClick={(e) => {
                e.stopPropagation();
                onSelectElementIds([]);
                setEditingId(null);
              }}
              style={{
                width: SLIDE_WIDTH,
                height: SLIDE_HEIGHT,
                transform: `scale(${zoom})`,
                transformOrigin: 'top left',
                backgroundColor: activeTheme.bg,
              }}
              className="relative overflow-hidden rounded-lg border border-[#2A3044] shadow-2xl shadow-black/75 will-change-transform"
            >
              {sortedElements.map((el) => {
                const isSelected = selectedElementIds.includes(el.id);
                const isConnector = el.kind === 'connector';

                return (
                  <div
                    key={el.id}
                    onPointerDown={(e) => handleElementPointerDown(e, el)}
                    onClick={(e) => e.stopPropagation()}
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
                      isSelected &&
                        !isConnector &&
                        'ring-2 ring-indigo-500 ring-offset-1 ring-offset-transparent',
                    )}
                  >
                    <SlideElementRenderer
                      element={el}
                      designElements={designElements}
                      isSelected={isSelected}
                      isEditing={editingId === el.id}
                      onTextCommit={handleTextCommit}
                      onStopEditing={() => setEditingId(null)}
                    />

                    {isSelected &&
                      !isConnector &&
                      !el.locked &&
                      editingId !== el.id && (
                        <>
                          {(
                            [
                              { h: 'nw', cls: '-top-1.5 -left-1.5 cursor-nwse-resize' },
                              { h: 'ne', cls: '-top-1.5 -right-1.5 cursor-nesw-resize' },
                              { h: 'sw', cls: '-bottom-1.5 -left-1.5 cursor-nesw-resize' },
                              { h: 'se', cls: '-bottom-1.5 -right-1.5 cursor-nwse-resize' },
                              {
                                h: 'n',
                                cls: '-top-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize',
                              },
                              {
                                h: 's',
                                cls: '-bottom-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize',
                              },
                              {
                                h: 'w',
                                cls: 'top-1/2 -left-1.5 -translate-y-1/2 cursor-ew-resize',
                              },
                              {
                                h: 'e',
                                cls: 'top-1/2 -right-1.5 -translate-y-1/2 cursor-ew-resize',
                              },
                            ] as Array<{ h: ResizeHandle; cls: string }>
                          ).map(({ h, cls }) => (
                            <div
                              key={h}
                              onPointerDown={(e) =>
                                handleResizePointerDown(e, el, h)
                              }
                              className={cn(
                                'absolute z-30 h-3 w-3 rounded-xs border border-indigo-400 bg-[#0F1118]',
                                cls,
                              )}
                            />
                          ))}
                        </>
                      )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Speaker Notes & Slide Title Strip */}
        <div className="border-t border-[#212430] bg-[#0F1117] px-4 py-2.5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2 sm:w-52">
              <span className="text-[10px] font-semibold tracking-wider text-[#6F778E] uppercase">
                Slide Title
              </span>
              <input
                type="text"
                value={activeSlide.title}
                onChange={(e) =>
                  updateActiveSlide((s) => ({ ...s, title: e.target.value }), false)
                }
                onBlur={() => onChangeSlides(slides, true)}
                className="h-7 min-w-0 flex-1 rounded-md border border-[#242836] bg-[#141720] px-2 text-xs text-[#E5E8F0] focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div className="flex flex-1 items-center gap-2">
              <span className="shrink-0 text-[10px] font-semibold tracking-wider text-[#6F778E] uppercase">
                Notes
              </span>
              <input
                type="text"
                value={activeSlide.notes}
                placeholder="Add speaker notes for presenter view..."
                onChange={(e) =>
                  updateActiveSlide((s) => ({ ...s, notes: e.target.value }), false)
                }
                onBlur={() => onChangeSlides(slides, true)}
                className="h-7 min-w-0 flex-1 rounded-md border border-[#242836] bg-[#141720] px-2.5 text-xs text-[#CBD2E1] placeholder-[#5F667A] focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
