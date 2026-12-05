import {
  ArrowLeft,
  Boxes,
  ChevronLeft,
  ChevronRight,
  LayoutTemplate,
  Lightbulb,
  Loader2,
  Presentation,
  Share2,
  Trash2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import * as Y from 'yjs';
import { useCollaboration } from '../collaboration';
import { DesignStudio } from '../components/studio/DesignStudio';
import { PresentationStudio } from '../components/studio/PresentationStudio';
import { SlideElementRenderer } from '../components/studio/SlideElementRenderer';
import { InteractiveCanvas } from '../components/workspace/InteractiveCanvas';
import { PerformanceDiagnosticPanel } from '../components/workspace/PerformanceDiagnosticPanel';
import { WorkspaceLeftToolbar } from '../components/workspace/WorkspaceLeftToolbar';
import { WorkspaceRightPanel } from '../components/workspace/WorkspaceRightPanel';
import { WorkspaceStatusBar } from '../components/workspace/WorkspaceStatusBar';
import {
  WorkspaceTopBar,
  type WorkspaceModule,
} from '../components/workspace/WorkspaceTopBar';
import { useAuth } from '../context/AuthContext';
import { useCanvasWorkspace } from '../hooks/useCanvasWorkspace';
import { MOCK_CURRENT_USER } from '../mocks/dashboardData';
import { projectService } from '../services/projectService';
import {
  loadStudioDocument,
  saveStudioDocument,
  SLIDE_HEIGHT,
  SLIDE_THEMES,
  SLIDE_WIDTH,
} from '../services/studioStorage';
import type { Project, ProjectTemplate } from '../types';
import type { ChatMessage, StudioMode } from '../types/canvas';
import type { DesignElement, PresentationSlide } from '../types/studio';
import { cn } from '../utils/format';

function isValidModule(value: string | null): value is WorkspaceModule {
  return (
    value === 'brainstorming' ||
    value === 'architecture' ||
    value === 'ui-wireframe' ||
    value === 'presentation'
  );
}

function templateToModule(template: ProjectTemplate): WorkspaceModule {
  if (
    template === 'architecture' ||
    template === 'ui-wireframe' ||
    template === 'presentation'
  ) {
    return template;
  }
  return 'brainstorming';
}

function IntegratedDesignWorkspace({
  project,
  projectName,
  activeModule,
  onSelectModule,
  collab,
  activeUser,
}: {
  project: Project;
  projectName: string;
  activeModule: 'ui-wireframe' | 'presentation';
  onSelectModule: (module: WorkspaceModule) => void;
  collab: ReturnType<typeof useCollaboration>;
  activeUser: { id: string; name: string };
}) {
  const [studioData, setStudioData] = useState(() =>
    loadStudioDocument(project),
  );
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedSlideElIds, setSelectedSlideElIds] = useState<string[]>([]);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [showCursors, setShowCursors] = useState(true);
  const [fitTrigger, setFitTrigger] = useState(0);
  const [shareToast, setShareToast] = useState<string | null>(null);
  const [presenting, setPresenting] = useState(false);

  const lastSyncedStudioRef = useRef<string>('');
  const seededInitialRef = useRef(false);

  // Sync DesignElements and Slides in real time through Y.Doc
  useEffect(() => {
    const doc = collab.document;
    const boards = collab.sharedCollections?.boards;
    if (!doc || !boards) return;

    const studioKey = '__studio_state__';

    const applyRemote = () => {
      const m = boards.get(studioKey);
      if (!m) return;
      const rawEls = m.get('designElements');
      const rawSlides = m.get('slides');
      if (typeof rawEls !== 'string' && typeof rawSlides !== 'string') return;

      const sig = `${typeof rawEls === 'string' ? rawEls : ''}|${typeof rawSlides === 'string' ? rawSlides : ''}`;
      if (sig === lastSyncedStudioRef.current) return;
      lastSyncedStudioRef.current = sig;

      setStudioData((prev) => {
        let nextElements = prev.designElements;
        let nextSlides = prev.slides;
        if (typeof rawEls === 'string') {
          try {
            nextElements = JSON.parse(rawEls) as DesignElement[];
          } catch {
            // ignore
          }
        }
        if (typeof rawSlides === 'string') {
          try {
            nextSlides = JSON.parse(rawSlides) as PresentationSlide[];
          } catch {
            // ignore
          }
        }
        const updated = {
          ...prev,
          designElements: nextElements,
          slides: nextSlides,
        };
        saveStudioDocument(updated);
        return updated;
      });
    };

    applyRemote();
    boards.observeDeep(applyRemote);
    return () => boards.unobserveDeep(applyRemote);
  }, [collab.document, collab.sharedCollections]);

  // Seed initial studio state once synced if room is empty and user is host
  useEffect(() => {
    const doc = collab.document;
    const boards = collab.sharedCollections?.boards;
    if (!doc || !boards || !collab.isSynced || seededInitialRef.current) return;

    const studioKey = '__studio_state__';
    if (boards.get(studioKey) || project.name.startsWith('Shared Room (')) {
      seededInitialRef.current = true;
      return;
    }

    seededInitialRef.current = true;
    const rawEls = JSON.stringify(studioData.designElements);
    const rawSlides = JSON.stringify(studioData.slides);
    lastSyncedStudioRef.current = `${rawEls}|${rawSlides}`;

    doc.transact(() => {
      const m = new Y.Map<unknown>();
      m.set('designElements', rawEls);
      m.set('slides', rawSlides);
      boards.set(studioKey, m);
    });
  }, [
    collab.document,
    collab.sharedCollections,
    collab.isSynced,
    project.name,
    studioData.designElements,
    studioData.slides,
  ]);

  // Keyboard navigation during fullscreen presentation
  useEffect(() => {
    if (!presenting) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPresenting(false);
      } else if (e.key === 'ArrowRight' || e.key === ' ') {
        setActiveSlideIdx((i) =>
          Math.min(studioData.slides.length - 1, i + 1),
        );
      } else if (e.key === 'ArrowLeft') {
        setActiveSlideIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [presenting, studioData.slides.length]);

  const pushStudioUpdate = useCallback(
    (nextElements: DesignElement[], nextSlides: PresentationSlide[]) => {
      const rawEls = JSON.stringify(nextElements);
      const rawSlides = JSON.stringify(nextSlides);
      lastSyncedStudioRef.current = `${rawEls}|${rawSlides}`;

      setStudioData((prev) => {
        const next = {
          ...prev,
          designElements: nextElements,
          slides: nextSlides,
          updatedAt: new Date().toISOString(),
        };
        saveStudioDocument(next);
        return next;
      });

      const doc = collab.document;
      const boards = collab.sharedCollections?.boards;
      if (doc && boards) {
        doc.transact(() => {
          let m = boards.get('__studio_state__');
          if (!m) {
            m = new Y.Map<unknown>();
            boards.set('__studio_state__', m);
          }
          m.set('designElements', rawEls);
          m.set('slides', rawSlides);
        });
      }
    },
    [collab.document, collab.sharedCollections],
  );

  const showToast = useCallback((msg: string) => {
    setShareToast(msg);
    window.setTimeout(() => setShareToast(null), 3500);
  }, []);

  const currentSlide =
    studioData.slides[
      Math.min(
        Math.max(0, activeSlideIdx),
        Math.max(0, studioData.slides.length - 1),
      )
    ];

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#0B0C10] text-[#F1F3F9]">
      <header className="flex h-13 shrink-0 items-center justify-between gap-3 border-b border-[#212430] bg-[#0F1117] px-4">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            to="/"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#262A38] bg-[#151822] px-2.5 text-xs font-medium text-[#CBD2E1] hover:bg-[#1B1F2C]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Dashboard</span>
          </Link>
          <span className="truncate text-xs font-semibold sm:text-[13px]">
            {projectName}
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Design studio switcher"
          className="flex items-center rounded-lg border border-[#252938] bg-[#141720] p-0.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={false}
            onClick={() => onSelectModule('brainstorming')}
            className="inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-[#8F96AB] transition-colors hover:text-[#E2E6F0]"
          >
            <Lightbulb className="h-3.5 w-3.5" />
            <span>Brainstorm</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={false}
            onClick={() => onSelectModule('architecture')}
            className="inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-[#8F96AB] transition-colors hover:text-[#E2E6F0]"
          >
            <Boxes className="h-3.5 w-3.5" />
            <span>Architecture</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeModule === 'ui-wireframe'}
            onClick={() => onSelectModule('ui-wireframe')}
            className={cn(
              'inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors',
              activeModule === 'ui-wireframe'
                ? 'bg-sky-500/20 text-sky-200 shadow-[inset_0_0_0_1px_rgba(14,165,233,0.4)]'
                : 'text-[#8F96AB] hover:text-[#E2E6F0]',
            )}
          >
            <LayoutTemplate className="h-3.5 w-3.5" />
            <span className="hidden md:inline">UI Design</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeModule === 'presentation'}
            onClick={() => onSelectModule('presentation')}
            className={cn(
              'inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors',
              activeModule === 'presentation'
                ? 'bg-violet-500/20 text-violet-200 shadow-[inset_0_0_0_1px_rgba(139,92,246,0.4)]'
                : 'text-[#8F96AB] hover:text-[#E2E6F0]',
            )}
          >
            <Presentation className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Presentations</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={cn(
              'inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-[11px] font-medium',
              collab.connectionStatus === 'connected' && collab.isSynced
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : collab.connectionStatus === 'disconnected'
                  ? 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-300',
            )}
          >
            {collab.connectionStatus === 'disconnected' ? (
              <WifiOff className="h-3 w-3" />
            ) : (
              <Wifi className="h-3 w-3" />
            )}
            <span>
              {collab.connectionStatus === 'connected' && collab.isSynced
                ? `Synced • ${Math.max(1, collab.collaborators.length)} active`
                : collab.connectionStatus === 'disconnected'
                  ? 'Offline'
                  : 'Syncing...'}
            </span>
          </span>

          <button
            type="button"
            onClick={() => {
              const shareUrl = `${window.location.origin}/workspace/${project.id}?studio=${activeModule}`;
              void navigator.clipboard?.writeText(shareUrl);
              showToast(`Copied invite link: ${shareUrl}`);
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-indigo-600 px-3 text-xs font-medium text-white hover:bg-indigo-500"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Share</span>
          </button>
        </div>
      </header>

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {activeModule === 'presentation' ? (
          <PresentationStudio
            projectName={projectName}
            slides={studioData.slides}
            activeSlideIndex={activeSlideIdx}
            onSelectSlideIndex={setActiveSlideIdx}
            selectedElementIds={selectedSlideElIds}
            onSelectElementIds={setSelectedSlideElIds}
            onChangeSlides={(nextSlides) =>
              pushStudioUpdate(studioData.designElements, nextSlides)
            }
            designElements={studioData.designElements}
            zoom={zoom}
            onZoomChange={setZoom}
            fitTrigger={fitTrigger}
            onStartPresent={() => setPresenting(true)}
            onExportSuccess={() =>
              showToast('Exported presentation deck (.pptx)')
            }
          />
        ) : (
          <DesignStudio
            elements={studioData.designElements}
            selectedIds={selectedIds}
            onSelectIds={setSelectedIds}
            onChangeElements={(nextEls) =>
              pushStudioUpdate(nextEls, studioData.slides)
            }
            zoom={zoom}
            onZoomChange={setZoom}
            showCursors={showCursors}
            onToggleCursors={() => setShowCursors((v) => !v)}
            onSimulateCollaboratorEdit={() => {}}
            fitTrigger={fitTrigger}
            remoteCursors={collab.collaborators
              .filter((c) => c.userId !== activeUser.id && c.cursorPosition)
              .map((c) => ({
                id: c.userId,
                name: c.username,
                color: c.cursorColor,
                x: c.cursorPosition!.x,
                y: c.cursorPosition!.y,
              }))}
            onCursorMove={(x, y) => collab.updateCursorPosition({ x, y })}
          />
        )}

        {shareToast && (
          <div className="pointer-events-auto absolute top-3 right-4 z-30 rounded-lg border border-emerald-500/30 bg-[#131817] px-3 py-2 text-xs text-emerald-300 shadow-xl">
            {shareToast}
          </div>
        )}
      </div>

      <footer className="flex h-7 shrink-0 items-center justify-between border-t border-[#212430] bg-[#0F1117] px-4 text-[11px] text-[#8A91A6]">
        <span>Signed in as {activeUser.name}</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFitTrigger((n) => n + 1)}
            className="hover:text-[#F1F3F9]"
          >
            Fit View
          </button>
          <span>{Math.round(zoom * 100)}%</span>
        </div>
      </footer>

      {presenting && currentSlide && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/95 p-6">
          <button
            type="button"
            onClick={() => setPresenting(false)}
            className="absolute top-4 right-4 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white hover:bg-white/20"
            title="Exit Presentation (Esc)"
          >
            <X className="h-4 w-4" />
          </button>

          <div
            style={{
              width: SLIDE_WIDTH,
              height: SLIDE_HEIGHT,
              backgroundColor: SLIDE_THEMES[currentSlide.theme].bg,
              transform: 'scale(min(1, calc(85vw / 960), calc(80vh / 540)))',
            }}
            className="relative overflow-hidden rounded-xl border border-white/10 shadow-2xl"
          >
            {currentSlide.elements.map((el) => (
              <div
                key={el.id}
                style={{
                  position: 'absolute',
                  left: el.x,
                  top: el.y,
                  width: el.width,
                  height: el.height,
                  zIndex: el.zIndex,
                }}
              >
                <SlideElementRenderer
                  element={el}
                  designElements={studioData.designElements}
                  isSelected={false}
                  isEditing={false}
                  readOnly
                />
              </div>
            ))}
          </div>

          <div className="mt-4 flex items-center gap-3 text-xs text-white/80">
            <button
              type="button"
              disabled={activeSlideIdx <= 0}
              onClick={() => setActiveSlideIdx((i) => Math.max(0, i - 1))}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/10 hover:bg-white/20 disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span>
              Slide {activeSlideIdx + 1} / {studioData.slides.length}
            </span>
            <button
              type="button"
              disabled={activeSlideIdx >= studioData.slides.length - 1}
              onClick={() =>
                setActiveSlideIdx((i) =>
                  Math.min(studioData.slides.length - 1, i + 1),
                )
              }
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/10 hover:bg-white/20 disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function IntegratedWorkspace({ project }: { project: Project }) {
  const { user } = useAuth();
  const activeUser = user ?? MOCK_CURRENT_USER;
  const [searchParams, setSearchParams] = useSearchParams();
  const studioParam = searchParams.get('studio');

  const collab = useCollaboration({
    projectId: project.id,
    userId: activeUser.id,
    username: activeUser.name,
    autoConnect: true,
  });

  const [displayProjectName, setDisplayProjectName] = useState(project.name);
  const [resolvedTemplate, setResolvedTemplate] = useState<ProjectTemplate>(
    project.template,
  );
  const [activeModule, setActiveModule] = useState<WorkspaceModule>(() =>
    isValidModule(studioParam)
      ? studioParam
      : templateToModule(project.template),
  );
  const metaSeededRef = useRef(false);

  // Sync project name & template through Y.Doc so teammates joining via link get the exact project name
  useEffect(() => {
    const doc = collab.document;
    const boards = collab.sharedCollections?.boards;
    if (!doc || !boards) return;

    const metaKey = '__project_meta__';

    const syncMeta = () => {
      const m = boards.get(metaKey);
      const remoteName = m?.get('name');
      const remoteTemplate = m?.get('template') as ProjectTemplate | undefined;
      if (typeof remoteName === 'string' && remoteName.trim()) {
        setDisplayProjectName(remoteName);
      }
      if (remoteTemplate) {
        setResolvedTemplate(remoteTemplate);
      }
    };

    syncMeta();
    boards.observeDeep(syncMeta);
    return () => boards.unobserveDeep(syncMeta);
  }, [collab.document, collab.sharedCollections]);

  useEffect(() => {
    const doc = collab.document;
    const boards = collab.sharedCollections?.boards;
    if (!doc || !boards || !collab.isSynced || metaSeededRef.current) return;

    const metaKey = '__project_meta__';
    if (!boards.get(metaKey) && !project.name.startsWith('Shared Room (')) {
      metaSeededRef.current = true;
      doc.transact(() => {
        const m = new Y.Map<unknown>();
        m.set('name', project.name);
        m.set('template', project.template);
        boards.set(metaKey, m);
      });
    } else {
      metaSeededRef.current = true;
    }
  }, [
    collab.document,
    collab.sharedCollections,
    collab.isSynced,
    project.name,
    project.template,
  ]);

  const handleSelectModule = useCallback(
    (mod: WorkspaceModule) => {
      setActiveModule(mod);
      setSearchParams({ studio: mod }, { replace: true });
    },
    [setSearchParams],
  );

  if (activeModule === 'ui-wireframe' || activeModule === 'presentation') {
    return (
      <IntegratedDesignWorkspace
        project={project}
        projectName={displayProjectName}
        activeModule={activeModule}
        onSelectModule={handleSelectModule}
        collab={collab}
        activeUser={activeUser}
      />
    );
  }

  return (
    <IntegratedCanvasWorkspace
      project={{
        ...project,
        name: displayProjectName,
        template: resolvedTemplate,
      }}
      activeStudioProp={activeModule}
      onSelectModule={handleSelectModule}
      collab={collab}
      activeUserId={activeUser.id}
    />
  );
}

function IntegratedCanvasWorkspace({
  project,
  activeStudioProp,
  onSelectModule,
  collab,
  activeUserId,
}: {
  project: Project;
  activeStudioProp: StudioMode;
  onSelectModule: (module: WorkspaceModule) => void;
  collab: ReturnType<typeof useCollaboration>;
  activeUserId: string;
}) {
  const ws = useCanvasWorkspace(project, activeStudioProp);
  const [rightPanelOpen, setRightPanelOpen] = useState(true);
  const [shareToast, setShareToast] = useState<string | null>(null);
  const [renderedCount, setRenderedCount] = useState(0);
  const canvasSizeRef = useRef({ width: 1100, height: 700 });

  const lastSyncedBoardRef = useRef<Record<StudioMode, string>>({
    brainstorming: '',
    architecture: '',
  });
  const lastSyncedChatRef = useRef<string>('');
  const seededStudiosRef = useRef<Record<StudioMode, boolean>>({
    brainstorming: false,
    architecture: false,
  });

  // Keep useCanvasWorkspace activeStudio synchronized with parent module tab
  useEffect(() => {
    if (ws.activeStudio !== activeStudioProp) {
      ws.setActiveStudio(activeStudioProp);
    }
  }, [activeStudioProp, ws]);

  const realRemoteCursors = collab.collaborators
    .filter((c) => c.userId !== activeUserId && c.cursorPosition)
    .map((c) => ({
      userId: c.userId,
      name: c.username,
      initials: c.username.slice(0, 2).toUpperCase(),
      color: c.cursorColor,
      x: c.cursorPosition!.x,
      y: c.cursorPosition!.y,
      studio: ws.activeStudio,
      selectedNodeIds: c.selectedObjectIds,
      lastActive: Date.now(),
      isSimulated: false,
    }));

  // Real-time Y.Doc -> local board & chat sync
  useEffect(() => {
    const doc = collab.document;
    const boards = collab.sharedCollections?.boards;
    if (!doc || !boards) return;

    const studio = ws.activeStudio;
    const boardKey = `__canvas_board_${studio}__`;
    const chatKey = '__chat_messages__';

    const readFromYjs = () => {
      const m = boards.get(boardKey);
      if (m) {
        const rawNodes = m.get('nodes');
        const rawConnectors = m.get('connectors');
        if (typeof rawNodes === 'string' && typeof rawConnectors === 'string') {
          const serialized = `${rawNodes}|${rawConnectors}`;
          if (serialized !== lastSyncedBoardRef.current[studio]) {
            try {
              const parsedNodes = JSON.parse(
                rawNodes,
              ) as typeof ws.activeBoard.nodes;
              const parsedConnectors = JSON.parse(
                rawConnectors,
              ) as typeof ws.activeBoard.connectors;
              lastSyncedBoardRef.current[studio] = serialized;
              ws.replaceBoardFromRemote(studio, parsedNodes, parsedConnectors);
            } catch {
              // ignore malformed JSON
            }
          }
        }
      }

      const chatMap = boards.get(chatKey);
      const rawMessages = chatMap?.get('items');
      if (
        typeof rawMessages === 'string' &&
        rawMessages !== lastSyncedChatRef.current
      ) {
        try {
          const parsedMessages = JSON.parse(rawMessages) as ChatMessage[];
          if (Array.isArray(parsedMessages)) {
            lastSyncedChatRef.current = rawMessages;
            ws.replaceMessagesFromRemote(parsedMessages);
          }
        } catch {
          // ignore malformed JSON
        }
      }
    };

    readFromYjs();
    boards.observeDeep(readFromYjs);
    return () => boards.unobserveDeep(readFromYjs);
  }, [
    collab.document,
    collab.sharedCollections,
    ws.activeStudio,
    ws.replaceBoardFromRemote,
    ws.replaceMessagesFromRemote,
  ]);

  // Push local board edits -> Y.Doc
  useEffect(() => {
    const doc = collab.document;
    const boards = collab.sharedCollections?.boards;
    if (!doc || !boards) return;

    const studio = ws.activeStudio;
    const boardKey = `__canvas_board_${studio}__`;
    const rawNodes = JSON.stringify(ws.activeBoard.nodes);
    const rawConnectors = JSON.stringify(ws.activeBoard.connectors);
    const serialized = `${rawNodes}|${rawConnectors}`;

    if (serialized === lastSyncedBoardRef.current[studio]) return;

    const existingRemote = boards.get(boardKey);

    // On initial mount, if remote board already exists in Yjs and we haven't read it yet, don't overwrite it
    if (existingRemote && !lastSyncedBoardRef.current[studio]) {
      return;
    }

    // If joining via share link and Yjs hasn't finished initial sync yet, wait for host board
    if (
      !existingRemote &&
      !collab.isSynced &&
      !seededStudiosRef.current[studio] &&
      project.name.startsWith('Shared Room (')
    ) {
      return;
    }

    seededStudiosRef.current[studio] = true;
    lastSyncedBoardRef.current[studio] = serialized;

    doc.transact(() => {
      let m = boards.get(boardKey);
      if (!m) {
        m = new Y.Map<unknown>();
        boards.set(boardKey, m);
      }
      m.set('nodes', rawNodes);
      m.set('connectors', rawConnectors);
    });
  }, [
    collab.document,
    collab.sharedCollections,
    collab.isSynced,
    project.name,
    ws.activeStudio,
    ws.activeBoard.nodes,
    ws.activeBoard.connectors,
  ]);

  // Push local chat messages -> Y.Doc
  useEffect(() => {
    const doc = collab.document;
    const boards = collab.sharedCollections?.boards;
    if (!doc || !boards) return;

    const chatKey = '__chat_messages__';
    const rawMessages = JSON.stringify(ws.workspace.messages);
    if (rawMessages === lastSyncedChatRef.current) return;

    const existingRemote = boards.get(chatKey);
    if (
      existingRemote &&
      !lastSyncedChatRef.current &&
      !collab.isSynced
    ) {
      return;
    }

    // Merge with any remote messages by ID so neither side loses chat history
    let merged = ws.workspace.messages;
    const remoteRaw = existingRemote?.get('items');
    if (typeof remoteRaw === 'string') {
      try {
        const remoteList = JSON.parse(remoteRaw) as ChatMessage[];
        if (Array.isArray(remoteList)) {
          const seen = new Set(remoteList.map((m) => m.id));
          const additions = ws.workspace.messages.filter(
            (m) => !seen.has(m.id),
          );
          if (additions.length === 0) {
            lastSyncedChatRef.current = remoteRaw;
            return;
          }
          merged = [...remoteList, ...additions];
        }
      } catch {
        // ignore
      }
    }

    const nextRaw = JSON.stringify(merged);
    lastSyncedChatRef.current = nextRaw;
    doc.transact(() => {
      let m = boards.get(chatKey);
      if (!m) {
        m = new Y.Map<unknown>();
        boards.set(chatKey, m);
      }
      m.set('items', nextRaw);
    });
  }, [
    collab.document,
    collab.sharedCollections,
    collab.isSynced,
    ws.workspace.messages,
  ]);

  const syncedNodes = ws.activeBoard.nodes;
  const syncedConnectors = ws.activeBoard.connectors;
  const selectedNodes = syncedNodes.filter((n) =>
    ws.selectedNodeIds.includes(n.id),
  );
  const selectedConnector =
    syncedConnectors.find((c) => c.id === ws.selectedConnectorId) ?? null;

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(ws.activeBoard, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.toLowerCase().replace(/\s+/g, '-')}-${ws.activeStudio}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const mergedCursors = useMemo(
    () => [
      ...realRemoteCursors,
      ...ws.remoteCursors.filter((c) => !c.userId.includes('-tab-')),
    ],
    [realRemoteCursors, ws.remoteCursors],
  );

  const liveSyncStatus = !ws.isOnline
    ? 'offline'
    : collab.connectionStatus === 'connected' && collab.isSynced
      ? 'synced'
      : collab.connectionStatus === 'disconnected'
        ? 'offline'
        : 'syncing';

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#0B0C10] text-[#F1F3F9]">
      <WorkspaceTopBar
        project={project}
        activeStudio={ws.activeStudio}
        onChangeStudio={(studio) => {
          ws.setActiveStudio(studio);
          onSelectModule(studio);
        }}
        activeModule={ws.activeStudio}
        onSelectModule={onSelectModule}
        canUndo={ws.canUndo || collab.canUndo}
        canRedo={ws.canRedo || collab.canRedo}
        undoCount={ws.undoCount + collab.undoCount}
        onUndo={() => {
          collab.undo();
          ws.undo();
        }}
        onRedo={() => {
          collab.redo();
          ws.redo();
        }}
        isOnline={ws.isOnline}
        simulatedOffline={ws.simulatedOffline}
        onToggleSimulatedOffline={() => ws.setSimulatedOffline((v) => !v)}
        simulatingTeam={ws.simulatingTeam}
        onToggleSimulatingTeam={() => ws.setSimulatingTeam((v) => !v)}
        rightPanelOpen={rightPanelOpen}
        onToggleRightPanel={() => setRightPanelOpen((v) => !v)}
        onOpenShare={() => {
          const shareUrl = `${window.location.origin}/workspace/${project.id}?studio=${ws.activeStudio}`;
          void navigator.clipboard?.writeText(shareUrl);
          setShareToast(`Copied invite link: ${shareUrl}`);
          window.setTimeout(() => setShareToast(null), 3500);
        }}
        onExportJson={handleExportJson}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <WorkspaceLeftToolbar
          studio={ws.activeStudio}
          activeTool={ws.activeTool}
          onSelectTool={ws.setActiveTool}
          onInsertNode={(kind) => ws.addNode(kind, 240, 180)}
          onLoadPreset={ws.loadStarterTemplate}
        />

        <main className="relative flex flex-1 overflow-hidden">
          <InteractiveCanvas
            studio={ws.activeStudio}
            nodes={syncedNodes}
            connectors={syncedConnectors}
            viewport={ws.activeBoard.viewport}
            activeTool={ws.activeTool}
            selectedNodeIds={ws.selectedNodeIds}
            selectedConnectorId={ws.selectedConnectorId}
            snapToGrid={ws.snapToGrid}
            remoteCursors={mergedCursors}
            onSetActiveTool={ws.setActiveTool}
            onSelectNodes={(ids) => {
              ws.setSelectedNodeIds(ids);
              collab.updateSelectedObjects(ids);
            }}
            onSelectConnector={ws.setSelectedConnectorId}
            onViewportChange={ws.setViewport}
            onAddNode={(kind, x, y) => {
              const id = ws.addNode(kind, x, y);
              collab.addObject({
                id: id ?? undefined,
                boardId: ws.activeStudio,
                type: kind === 'sticky' ? 'sticky-note' : 'architecture-block',
                x,
                y,
                width: 160,
                height: 90,
                fill: '#1E2230',
                stroke: '#6366F1',
                rotation: 0,
                text: kind,
                createdBy: activeUserId,
              });
            }}
            onAddMindMapBranch={ws.addMindMapBranch}
            onPreviewTransforms={ws.previewNodeTransforms}
            onCommitSnapshots={(before, desc) => {
              ws.commitNodeSnapshots(before, desc);
              before.forEach((b) => {
                const current = syncedNodes.find((n) => n.id === b.id);
                if (current) {
                  collab.updateObject(b.id, {
                    x: current.x,
                    y: current.y,
                    width: current.width,
                    height: current.height,
                  });
                }
              });
            }}
            onCommitEdit={(nodeId, title, body) => {
              ws.updateNodeFields(nodeId, { title, body }, 'Edit node text');
              const existing = collab.objects.find((o) => o.id === nodeId);
              if (existing) {
                collab.deleteText(nodeId, 0, existing.text.length);
                collab.insertText(nodeId, 0, title);
              }
            }}
            onAddConnector={ws.addConnector}
            onUpdateConnectorLabel={(connectorId, label) =>
              ws.updateConnectorFields(connectorId, { label })
            }
            onDeleteSelection={() => {
              ws.selectedNodeIds.forEach((id) => collab.deleteObject(id));
              ws.deleteSelection();
            }}
            onDuplicateSelection={ws.duplicateSelection}
            onUndo={() => {
              collab.undo();
              ws.undo();
            }}
            onRedo={() => {
              collab.redo();
              ws.redo();
            }}
            onBroadcastCursor={(x, y) => {
              ws.broadcastCursor(x, y);
              collab.updateCursorPosition({ x, y });
            }}
            canvasSizeRef={canvasSizeRef}
            onRenderedCountChange={setRenderedCount}
          />

          <PerformanceDiagnosticPanel
            totalObjects={syncedNodes.length}
            renderedObjects={renderedCount || syncedNodes.length}
            collaboratorCount={Math.max(1, collab.collaborators.length)}
            connectionStatus={collab.connectionStatus}
            isSynced={collab.isSynced}
            isOfflineReady={collab.isOfflineReady}
            storageError={collab.storageError}
            undoCount={collab.undoCount + ws.undoCount}
            redoCount={collab.redoCount + ws.redoCount}
            updateCount={collab.updateCount}
            getEncodedSizeBytes={collab.getEncodedSizeBytes}
          />

          {(ws.selectedNodeIds.length > 0 || ws.selectedConnectorId) && (
            <div className="pointer-events-auto absolute top-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-lg border border-[#2A2F3E] bg-[#131620]/95 px-3 py-1.5 text-xs shadow-xl backdrop-blur-sm">
              <span className="text-[#9CA3B8]">
                {ws.selectedNodeIds.length > 0
                  ? `${ws.selectedNodeIds.length} selected`
                  : 'Connector selected'}
              </span>
              <button
                type="button"
                onClick={() => {
                  ws.selectedNodeIds.forEach((id) => collab.deleteObject(id));
                  ws.deleteSelection();
                }}
                className="inline-flex items-center gap-1 rounded-md bg-rose-500/15 px-2 py-1 font-medium text-rose-300 transition-colors hover:bg-rose-500/25"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            </div>
          )}

          {shareToast && (
            <div className="pointer-events-auto absolute top-3 right-4 z-30 rounded-lg border border-emerald-500/30 bg-[#131817] px-3 py-2 text-xs text-emerald-300 shadow-xl">
              {shareToast}
            </div>
          )}
        </main>

        {rightPanelOpen && (
          <WorkspaceRightPanel
            studio={ws.activeStudio}
            selectedNodes={selectedNodes}
            selectedConnector={selectedConnector}
            messages={ws.workspace.messages}
            isOnline={ws.isOnline}
            onUpdateNode={ws.updateNodeFields}
            onUpdateConnector={ws.updateConnectorFields}
            onDeleteSelection={ws.deleteSelection}
            onDuplicateSelection={ws.duplicateSelection}
            onChangeLayerOrder={ws.changeLayerOrder}
            onAddMindMapBranch={ws.addMindMapBranch}
            onSendMessage={ws.sendChatMessage}
            onFocusNode={ws.focusNode}
          />
        )}
      </div>

      <WorkspaceStatusBar
        fps={ws.fps}
        frameTimeMs={ws.frameTimeMs}
        fpsHistory={ws.fpsHistory}
        nodeCount={syncedNodes.length}
        connectorCount={syncedConnectors.length}
        collaboratorCount={
          Math.max(1, collab.collaborators.length) +
          (ws.simulatingTeam ? 2 : 0)
        }
        syncLatencyMs={ws.syncLatencyMs}
        syncStatus={liveSyncStatus}
        pendingOpCount={ws.pendingOpCount}
        opLogCount={ws.opLogCount}
        zoom={ws.activeBoard.viewport.zoom}
        snapToGrid={ws.snapToGrid}
        onToggleSnapToGrid={() => ws.setSnapToGrid((prev) => !prev)}
        onZoomIn={() =>
          ws.setViewport((prev) => ({
            ...prev,
            zoom: Math.min(2.5, prev.zoom + 0.15),
          }))
        }
        onZoomOut={() =>
          ws.setViewport((prev) => ({
            ...prev,
            zoom: Math.max(0.25, prev.zoom - 0.15),
          }))
        }
        onResetZoom={() => ws.setViewport((prev) => ({ ...prev, zoom: 1 }))}
        onFitToScreen={() =>
          ws.fitToScreen(
            canvasSizeRef.current.width,
            canvasSizeRef.current.height,
          )
        }
        onRunStressTest={ws.runStressTest}
      />
    </div>
  );
}

export function WorkspacePlaceholder() {
  const { projectId } = useParams<{ projectId: string }>();
  const [project, setProject] = useState<Project | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadProject() {
      if (!projectId) {
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      setError(null);
      try {
        const fetched = await projectService.getProjectById(projectId);
        if (active) {
          if (fetched) {
            setProject(fetched);
          } else {
            const joinedProject: Project = {
              id: projectId,
              name: `Shared Room (${projectId})`,
              description: 'Joined via shared workspace link.',
              template: 'brainstorming',
              workspaceId: 'ws-core',
              ownership: 'shared',
              boardCount: 1,
              updatedAt: new Date().toISOString(),
              createdAt: new Date().toISOString(),
              isStarred: false,
              collaborators: [],
              inviteLink: window.location.href,
              isMock: true,
            };
            setProject(joinedProject);
          }
        }
      } catch {
        // If backend returns 403/404 (e.g. another user's shared link before membership is added),
        // open the shared Yjs collaborative room so real-time sync still works.
        if (active) {
          setProject({
            id: projectId,
            name: `Shared Room (${projectId})`,
            description: 'Joined via shared workspace link.',
            template: 'brainstorming',
            workspaceId: 'ws-core',
            ownership: 'shared',
            boardCount: 1,
            updatedAt: new Date().toISOString(),
            createdAt: new Date().toISOString(),
            isStarred: false,
            collaborators: [],
            inviteLink: window.location.href,
            isMock: false,
          });
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }
    void loadProject();
    return () => {
      active = false;
    };
  }, [projectId]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0C10] text-xs text-[#9CA3B8]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-400" />
        Loading project workspace...
      </div>
    );
  }

  if (error || !projectId || !project) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#0B0C10] p-6 text-center text-[#F1F3F9]">
        <p className="text-sm font-semibold">
          {error ? 'Failed to load project' : 'Project not found'}
        </p>
        <p className="mt-1 text-xs text-[#9CA3B8]">
          {error ?? 'Missing project ID.'}
        </p>
        <Link
          to="/"
          className="mt-4 inline-flex h-8 items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 text-xs font-medium text-white hover:bg-indigo-500"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Return to Dashboard
        </Link>
      </div>
    );
  }

  return <IntegratedWorkspace project={project} />;
}
