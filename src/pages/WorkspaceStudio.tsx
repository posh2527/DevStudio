import {
  ArrowLeft,
  LayoutTemplate,
  Loader2,
  MessageSquare,
  PanelRightClose,
  PanelRightOpen,
  Presentation,
  Redo2,
  Share2,
  Sliders,
  Undo2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { DesignStudio } from '../components/studio/DesignStudio';
import { PerformanceStatusBar } from '../components/studio/PerformanceStatusBar';
import { PresentationStudio } from '../components/studio/PresentationStudio';
import { PresenterOverlay } from '../components/studio/PresenterOverlay';
import { PropertiesPanel } from '../components/studio/PropertiesPanel';
import { TeamDiscussionPanel } from '../components/studio/TeamDiscussionPanel';
import { AvatarStack } from '../components/ui/AvatarStack';
import { Badge } from '../components/ui/Badge';
import { DevStudioLogo } from '../components/ui/Logo';
import { ToastContainer, type ToastMessage } from '../components/ui/Toast';
import { ENV_CONFIG } from '../config/env';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import {
  MOCK_COLLABORATORS,
  MOCK_CURRENT_USER,
  TEMPLATE_DEFINITIONS,
} from '../mocks/dashboardData';
import { projectService } from '../services/projectService';
import {
  createDesignComponent,
  loadStudioDocument,
  saveStudioDocument,
  uid,
} from '../services/studioStorage';
import type { Project } from '../types';
import type {
  ChatMessage,
  DesignElement,
  PresentationSlide,
  ProjectStudioDocument,
  SlideElement,
  StudioMode,
} from '../types/studio';
import { cn } from '../utils/format';

export function WorkspaceStudio() {
  const { projectId } = useParams<{ projectId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const browserOnline = useOnlineStatus();

  const [project, setProject] = useState<Project | null>(null);
  const [studioDoc, setStudioDoc] = useState<ProjectStudioDocument | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Active studio mode
  const [studioMode, setStudioMode] = useState<StudioMode>(() => {
    const param = searchParams.get('studio');
    return param === 'presentations' ? 'presentations' : 'design';
  });

  // Design studio state
  const [designSelectedIds, setDesignSelectedIds] = useState<string[]>([]);
  const [designZoom, setDesignZoom] = useState(0.85);
  const [designFitTrigger, setDesignFitTrigger] = useState(0);
  const [showCursors, setShowCursors] = useState(true);

  // Presentation studio state
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [slideSelectedIds, setSlideSelectedIds] = useState<string[]>([]);
  const [slideZoom, setSlideZoom] = useState(0.82);
  const [slideFitTrigger, setSlideFitTrigger] = useState(0);
  const [isPresenting, setIsPresenting] = useState(false);

  // Right panel state
  const [rightPanelOpen, setRightPanelOpen] = useState(true);
  const [rightTab, setRightTab] = useState<'properties' | 'chat'>('properties');

  // Offline / Sync state
  const [simulatedOffline, setSimulatedOffline] = useState(false);
  const isOffline = !browserOnline || simulatedOffline;
  const [syncState, setSyncState] = useState<'synced' | 'syncing' | 'offline-saved'>('synced');
  const [pendingCount, setPendingCount] = useState(0);

  // Personal Undo / Redo Stacks (kept separate for Design and Presentations)
  const [designUndo, setDesignUndo] = useState<DesignElement[][]>([]);
  const [designRedo, setDesignRedo] = useState<DesignElement[][]>([]);
  const [slidesUndo, setSlidesUndo] = useState<PresentationSlide[][]>([]);
  const [slidesRedo, setSlidesRedo] = useState<PresentationSlide[][]>([]);

  const lastCommittedDesignRef = useRef<DesignElement[]>([]);
  const lastCommittedSlidesRef = useRef<PresentationSlide[]>([]);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `ws-toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3600);
  }, []);

  // Load project + studio doc
  useEffect(() => {
    let active = true;
    async function load() {
      if (!projectId) {
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      setError(null);
      try {
        const fetched = await projectService.getProjectById(projectId);
        if (!active) return;
        setProject(fetched);
        if (fetched) {
          const loadedDoc = loadStudioDocument(fetched);
          setStudioDoc(loadedDoc);
          lastCommittedDesignRef.current = loadedDoc.designElements;
          lastCommittedSlidesRef.current = loadedDoc.slides;

          const param = searchParams.get('studio');
          if (param === 'presentations' || param === 'design') {
            setStudioMode(param);
          } else if (fetched.template === 'presentation') {
            setStudioMode('presentations');
          } else {
            setStudioMode('design');
          }
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Unable to open project.',
          );
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [projectId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Persist studio doc automatically on every update
  const persistDoc = useCallback(
    (nextDoc: ProjectStudioDocument) => {
      saveStudioDocument(nextDoc);
      if (isOffline) {
        setSyncState('offline-saved');
        setPendingCount((c) => c + 1);
      } else {
        setSyncState('syncing');
        window.setTimeout(() => {
          setSyncState('synced');
        }, 260);
      }
    },
    [isOffline],
  );

  // Flush pending offline changes & queued messages upon reconnection
  const flushOfflineQueue = useCallback(() => {
    setStudioDoc((current) => {
      if (!current) return current;
      const hasPendingMsgs = current.messages.some(
        (m) => m.syncStatus === 'pending',
      );
      if (!hasPendingMsgs && pendingCount === 0) return current;

      setSyncState('syncing');
      const flushed: ProjectStudioDocument = {
        ...current,
        messages: current.messages.map((m) => ({
          ...m,
          syncStatus: 'synced',
        })),
        updatedAt: new Date().toISOString(),
      };
      saveStudioDocument(flushed);
      window.setTimeout(() => {
        setPendingCount(0);
        setSyncState('synced');
        pushToast({
          title: 'Connection restored',
          description: 'Offline edits and queued messages synced conflict-free.',
          variant: 'success',
        });
      }, 450);
      return flushed;
    });
  }, [pendingCount, pushToast]);

  useEffect(() => {
    const onBrowserOnline = () => {
      if (!simulatedOffline) {
        flushOfflineQueue();
      }
    };
    window.addEventListener('online', onBrowserOnline);
    return () => window.removeEventListener('online', onBrowserOnline);
  }, [flushOfflineQueue, simulatedOffline]);

  const handleToggleSimulatedOffline = useCallback(() => {
    setSimulatedOffline((wasOffline) => {
      const nextOffline = !wasOffline;
      if (!nextOffline && browserOnline) {
        window.setTimeout(() => flushOfflineQueue(), 0);
      }
      return nextOffline;
    });
  }, [browserOnline, flushOfflineQueue]);

  const handleSwitchStudio = (nextMode: StudioMode) => {
    setStudioMode(nextMode);
    setSearchParams({ studio: nextMode }, { replace: true });
  };

  // --- Design Elements Mutation & Personal Undo ---
  const handleChangeDesignElements = useCallback(
    (next: DesignElement[], recordHistory = true) => {
      setStudioDoc((prev) => {
        if (!prev) return prev;
        const updated: ProjectStudioDocument = {
          ...prev,
          designElements: next,
          updatedAt: new Date().toISOString(),
        };
        if (recordHistory) {
          persistDoc(updated);
        }
        return updated;
      });

      if (recordHistory) {
        const snapshot = lastCommittedDesignRef.current;
        if (snapshot !== next) {
          setDesignUndo((u) => [...u.slice(-39), snapshot]);
          setDesignRedo([]);
          lastCommittedDesignRef.current = next;
        }
      }
    },
    [persistDoc],
  );

  // --- Slides Mutation & Personal Undo ---
  const handleChangeSlides = useCallback(
    (next: PresentationSlide[], recordHistory = true) => {
      setStudioDoc((prev) => {
        if (!prev) return prev;
        const updated: ProjectStudioDocument = {
          ...prev,
          slides: next,
          updatedAt: new Date().toISOString(),
        };
        if (recordHistory) {
          persistDoc(updated);
        }
        return updated;
      });

      if (recordHistory) {
        const snapshot = lastCommittedSlidesRef.current;
        if (snapshot !== next) {
          setSlidesUndo((u) => [...u.slice(-39), snapshot]);
          setSlidesRedo([]);
          lastCommittedSlidesRef.current = next;
        }
      }
    },
    [persistDoc],
  );

  // Personal Undo: preserves elements authored by other collaborators!
  const handleUndo = useCallback(() => {
    if (!studioDoc) return;
    if (studioMode === 'design') {
      if (designUndo.length === 0) return;
      const prevState = designUndo[designUndo.length - 1];
      const currentState = studioDoc.designElements;
      const remoteItems = currentState.filter(
        (el) => el.authorId && el.authorId !== MOCK_CURRENT_USER.id,
      );
      const localPrev = prevState.filter(
        (el) => !el.authorId || el.authorId === MOCK_CURRENT_USER.id,
      );
      const merged = [...localPrev, ...remoteItems];
      setDesignUndo((u) => u.slice(0, -1));
      setDesignRedo((r) => [...r, currentState]);
      lastCommittedDesignRef.current = merged;
      const updatedDoc: ProjectStudioDocument = {
        ...studioDoc,
        designElements: merged,
        updatedAt: new Date().toISOString(),
      };
      setStudioDoc(updatedDoc);
      persistDoc(updatedDoc);
      setDesignSelectedIds([]);
    } else {
      if (slidesUndo.length === 0) return;
      const prevSlides = slidesUndo[slidesUndo.length - 1];
      const currentSlides = studioDoc.slides;
      setSlidesUndo((u) => u.slice(0, -1));
      setSlidesRedo((r) => [...r, currentSlides]);
      lastCommittedSlidesRef.current = prevSlides;
      const updatedDoc: ProjectStudioDocument = {
        ...studioDoc,
        slides: prevSlides,
        updatedAt: new Date().toISOString(),
      };
      setStudioDoc(updatedDoc);
      persistDoc(updatedDoc);
      setActiveSlideIndex((i) => Math.min(i, Math.max(0, prevSlides.length - 1)));
      setSlideSelectedIds([]);
    }
  }, [designUndo, persistDoc, slidesUndo, studioDoc, studioMode]);

  const handleRedo = useCallback(() => {
    if (!studioDoc) return;
    if (studioMode === 'design') {
      if (designRedo.length === 0) return;
      const nextState = designRedo[designRedo.length - 1];
      const currentState = studioDoc.designElements;
      const remoteItems = currentState.filter(
        (el) => el.authorId && el.authorId !== MOCK_CURRENT_USER.id,
      );
      const localNext = nextState.filter(
        (el) => !el.authorId || el.authorId === MOCK_CURRENT_USER.id,
      );
      const merged = [...localNext, ...remoteItems];
      setDesignRedo((r) => r.slice(0, -1));
      setDesignUndo((u) => [...u, currentState]);
      lastCommittedDesignRef.current = merged;
      const updatedDoc: ProjectStudioDocument = {
        ...studioDoc,
        designElements: merged,
        updatedAt: new Date().toISOString(),
      };
      setStudioDoc(updatedDoc);
      persistDoc(updatedDoc);
      setDesignSelectedIds([]);
    } else {
      if (slidesRedo.length === 0) return;
      const nextSlides = slidesRedo[slidesRedo.length - 1];
      const currentSlides = studioDoc.slides;
      setSlidesRedo((r) => r.slice(0, -1));
      setSlidesUndo((u) => [...u, currentSlides]);
      lastCommittedSlidesRef.current = nextSlides;
      const updatedDoc: ProjectStudioDocument = {
        ...studioDoc,
        slides: nextSlides,
        updatedAt: new Date().toISOString(),
      };
      setStudioDoc(updatedDoc);
      persistDoc(updatedDoc);
      setSlideSelectedIds([]);
    }
  }, [designRedo, persistDoc, slidesRedo, studioDoc, studioMode]);

  // Simulate collaborator remote edit (shows personal undo won't erase peer work)
  const handleSimulateCollaboratorEdit = useCallback(() => {
    if (!studioDoc) return;
    const peer = MOCK_COLLABORATORS[1];
    const maxZ = studioDoc.designElements.reduce(
      (max, el) => Math.max(max, el.zIndex),
      0,
    );
    const peerCard = createDesignComponent(
      'card',
      500 + (studioDoc.designElements.length % 4) * 28,
      560 + (studioDoc.designElements.length % 3) * 24,
      maxZ + 1,
      {
        name: `${peer.name.split(' ')[0]}'s Card`,
        text: `Review Note (${peer.initials})`,
        subtext: 'Added by collaborator — preserved across your personal Undo.',
        strokeColor: peer.avatarColor,
        authorId: peer.id,
      },
    );
    const next = [...studioDoc.designElements, peerCard];
    const updated: ProjectStudioDocument = {
      ...studioDoc,
      designElements: next,
      updatedAt: new Date().toISOString(),
    };
    setStudioDoc(updated);
    lastCommittedDesignRef.current = next;
    saveStudioDocument(updated);
    pushToast({
      title: `${peer.name} added a component`,
      description: 'Try Ctrl+Z — personal undo preserves peer edits.',
      variant: 'info',
    });
  }, [pushToast, studioDoc]);

  // --- Selection & Properties Helpers ---
  const activeSlide = studioDoc?.slides[activeSlideIndex] ?? null;

  const selectedElement = useMemo(() => {
    if (!studioDoc) return null;
    if (studioMode === 'design') {
      const firstId = designSelectedIds[0];
      return studioDoc.designElements.find((el) => el.id === firstId) ?? null;
    }
    const firstId = slideSelectedIds[0];
    return activeSlide?.elements.find((el) => el.id === firstId) ?? null;
  }, [activeSlide, designSelectedIds, slideSelectedIds, studioDoc, studioMode]);

  const handleUpdateSelected = useCallback(
    (patch: Partial<DesignElement> | Partial<SlideElement>) => {
      if (!studioDoc || !selectedElement) return;
      if (studioMode === 'design') {
        const next = studioDoc.designElements.map((el) =>
          designSelectedIds.includes(el.id)
            ? { ...el, ...(patch as Partial<DesignElement>) }
            : el,
        );
        handleChangeDesignElements(next, true);
      } else if (activeSlide) {
        const nextSlides = studioDoc.slides.map((s, idx) =>
          idx === activeSlideIndex
            ? {
                ...s,
                elements: s.elements.map((el) =>
                  slideSelectedIds.includes(el.id)
                    ? { ...el, ...(patch as Partial<SlideElement>) }
                    : el,
                ),
              }
            : s,
        );
        handleChangeSlides(nextSlides, true);
      }
    },
    [
      activeSlide,
      activeSlideIndex,
      designSelectedIds,
      handleChangeDesignElements,
      handleChangeSlides,
      selectedElement,
      slideSelectedIds,
      studioDoc,
      studioMode,
    ],
  );

  const handleDeleteSelected = useCallback(() => {
    if (!studioDoc) return;
    if (studioMode === 'design' && designSelectedIds.length > 0) {
      const next = studioDoc.designElements.filter(
        (el) => !designSelectedIds.includes(el.id),
      );
      handleChangeDesignElements(next, true);
      setDesignSelectedIds([]);
    } else if (
      studioMode === 'presentations' &&
      activeSlide &&
      slideSelectedIds.length > 0
    ) {
      const nextSlides = studioDoc.slides.map((s, idx) =>
        idx === activeSlideIndex
          ? {
              ...s,
              elements: s.elements.filter(
                (el) => !slideSelectedIds.includes(el.id),
              ),
            }
          : s,
      );
      handleChangeSlides(nextSlides, true);
      setSlideSelectedIds([]);
    }
  }, [
    activeSlide,
    activeSlideIndex,
    designSelectedIds,
    handleChangeDesignElements,
    handleChangeSlides,
    slideSelectedIds,
    studioDoc,
    studioMode,
  ]);

  const handleDuplicateSelected = useCallback(() => {
    if (!studioDoc) return;
    if (studioMode === 'design' && designSelectedIds.length > 0) {
      const maxZ = studioDoc.designElements.reduce(
        (max, el) => Math.max(max, el.zIndex),
        0,
      );
      const clones = studioDoc.designElements
        .filter((el) => designSelectedIds.includes(el.id))
        .map((el, i) => ({
          ...el,
          id: uid('des'),
          x: el.x + 24,
          y: el.y + 24,
          x2: el.x2 !== undefined ? el.x2 + 24 : undefined,
          y2: el.y2 !== undefined ? el.y2 + 24 : undefined,
          zIndex: maxZ + i + 1,
          authorId: MOCK_CURRENT_USER.id,
        }));
      handleChangeDesignElements(
        [...studioDoc.designElements, ...clones],
        true,
      );
      setDesignSelectedIds(clones.map((c) => c.id));
    } else if (
      studioMode === 'presentations' &&
      activeSlide &&
      slideSelectedIds.length > 0
    ) {
      const maxZ = activeSlide.elements.reduce(
        (max, el) => Math.max(max, el.zIndex),
        0,
      );
      const clones = activeSlide.elements
        .filter((el) => slideSelectedIds.includes(el.id))
        .map((el, i) => ({
          ...el,
          id: uid('sl-el'),
          x: el.x + 20,
          y: el.y + 20,
          x2: el.x2 !== undefined ? el.x2 + 20 : undefined,
          y2: el.y2 !== undefined ? el.y2 + 20 : undefined,
          zIndex: maxZ + i + 1,
          authorId: MOCK_CURRENT_USER.id,
        }));
      const nextSlides = studioDoc.slides.map((s, idx) =>
        idx === activeSlideIndex
          ? { ...s, elements: [...s.elements, ...clones] }
          : s,
      );
      handleChangeSlides(nextSlides, true);
      setSlideSelectedIds(clones.map((c) => c.id));
    }
  }, [
    activeSlide,
    activeSlideIndex,
    designSelectedIds,
    handleChangeDesignElements,
    handleChangeSlides,
    slideSelectedIds,
    studioDoc,
    studioMode,
  ]);

  const handleReorderLayer = useCallback(
    (direction: 'forward' | 'backward') => {
      if (!studioDoc || !selectedElement) return;
      if (studioMode === 'design') {
        const zValues = studioDoc.designElements.map((e) => e.zIndex);
        const targetZ =
          direction === 'forward'
            ? Math.max(...zValues) + 1
            : Math.max(0, Math.min(...zValues) - 1);
        handleUpdateSelected({ zIndex: targetZ });
      } else if (activeSlide) {
        const zValues = activeSlide.elements.map((e) => e.zIndex);
        const targetZ =
          direction === 'forward'
            ? Math.max(...zValues) + 1
            : Math.max(0, Math.min(...zValues) - 1);
        handleUpdateSelected({ zIndex: targetZ });
      }
    },
    [activeSlide, handleUpdateSelected, selectedElement, studioDoc, studioMode],
  );

  // Global keyboard shortcuts (Undo/Redo, Delete, Duplicate, Arrow nudge)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isPresenting) return;
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isInput) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        handleDuplicateSelected();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        handleDeleteSelected();
      } else if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)
      ) {
        const hasSelection =
          studioMode === 'design'
            ? designSelectedIds.length > 0
            : slideSelectedIds.length > 0;
        if (!hasSelection || !studioDoc) return;
        e.preventDefault();
        const step = e.shiftKey ? 10 : 2;
        const dx =
          e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy =
          e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;

        if (studioMode === 'design') {
          const next = studioDoc.designElements.map((el) =>
            designSelectedIds.includes(el.id) && !el.locked
              ? {
                  ...el,
                  x: el.x + dx,
                  y: el.y + dy,
                  x2: el.x2 !== undefined ? el.x2 + dx : undefined,
                  y2: el.y2 !== undefined ? el.y2 + dy : undefined,
                }
              : el,
          );
          handleChangeDesignElements(next, true);
        } else if (activeSlide) {
          const nextSlides = studioDoc.slides.map((s, idx) =>
            idx === activeSlideIndex
              ? {
                  ...s,
                  elements: s.elements.map((el) =>
                    slideSelectedIds.includes(el.id) && !el.locked
                      ? {
                          ...el,
                          x: el.x + dx,
                          y: el.y + dy,
                          x2: el.x2 !== undefined ? el.x2 + dx : undefined,
                          y2: el.y2 !== undefined ? el.y2 + dy : undefined,
                        }
                      : el,
                  ),
                }
              : s,
          );
          handleChangeSlides(nextSlides, true);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeSlide,
    activeSlideIndex,
    designSelectedIds,
    handleChangeDesignElements,
    handleChangeSlides,
    handleDeleteSelected,
    handleDuplicateSelected,
    handleRedo,
    handleUndo,
    isPresenting,
    slideSelectedIds,
    studioDoc,
    studioMode,
  ]);

  // Team Discussion messaging
  const handleSendMessage = (content: string) => {
    if (!studioDoc || !project) return;
    const nowTime = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    const newMsg: ChatMessage = {
      id: uid('msg'),
      projectId: project.id,
      senderId: MOCK_CURRENT_USER.id,
      senderName: MOCK_CURRENT_USER.name,
      senderInitials: MOCK_CURRENT_USER.initials,
      senderColor: MOCK_CURRENT_USER.avatarColor,
      senderRole: 'Owner',
      content,
      timestamp: nowTime,
      syncStatus: isOffline ? 'pending' : 'synced',
    };
    const updated: ProjectStudioDocument = {
      ...studioDoc,
      messages: [...studioDoc.messages, newMsg],
      updatedAt: new Date().toISOString(),
    };
    setStudioDoc(updated);
    persistDoc(updated);
  };

  const handleShareWorkspace = async () => {
    const shareUrl = window.location.href;
    try {
      await navigator.clipboard.writeText(shareUrl);
      pushToast({
        title: 'Workspace link copied',
        description: shareUrl,
        variant: 'success',
      });
    } catch {
      pushToast({
        title: 'Share URL ready',
        description: shareUrl,
        variant: 'info',
      });
    }
  };

  const templateLabel =
    TEMPLATE_DEFINITIONS.find((t) => t.id === project?.template)?.label ??
    'Canvas';

  const canUndo =
    studioMode === 'design' ? designUndo.length > 0 : slidesUndo.length > 0;
  const canRedo =
    studioMode === 'design' ? designRedo.length > 0 : slidesRedo.length > 0;

  const dashboardPath = ENV_CONFIG.STUDIO_MODULE === 'all' ? '/' : '/dashboard';

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#0B0C10] text-[#9CA3B8]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-400" />
        <span className="text-xs">Loading DevStudio workspace...</span>
      </div>
    );
  }

  if (error || !project || !studioDoc) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-[#0B0C10] p-6 text-center">
        <p className="text-sm font-semibold text-[#F1F3F9]">
          {error ?? 'Project not found'}
        </p>
        <p className="mt-1 text-xs text-[#8A91A6]">
          Return to the dashboard to open or create a workspace project.
        </p>
        <Link
          to={dashboardPath}
          className="mt-4 inline-flex h-8 items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 text-xs font-medium text-white hover:bg-indigo-500"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Dashboard</span>
        </Link>
      </div>
    );
  }

  const objectCount =
    studioMode === 'design'
      ? studioDoc.designElements.length
      : studioDoc.slides.reduce((acc, s) => acc + s.elements.length, 0);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#0B0C10] text-[#F1F3F9]">
      {/* Top Workspace Navigation */}
      <header className="flex h-13 shrink-0 items-center justify-between gap-3 border-b border-[#212430] bg-[#0F1117] px-3 sm:px-4">
        {/* Left: Back + Project Name */}
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            to={dashboardPath}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#262A38] bg-[#151822] px-2.5 text-xs font-medium text-[#CBD2E1] transition-colors hover:border-[#343A4E] hover:bg-[#1B1F2C] hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Dashboard</span>
          </Link>

          <div className="hidden h-4 w-px bg-[#242836] sm:block" />

          <div className="flex min-w-0 items-center gap-2">
            <DevStudioLogo className="hidden h-6 w-6 shrink-0 sm:block" />
            <h1 className="truncate text-xs font-semibold text-[#F1F3F9] sm:text-sm">
              {project.name}
            </h1>
            <Badge variant="subtle" className="hidden lg:inline-flex">
              {templateLabel}
            </Badge>
          </div>
        </div>

        {/* Center: Studio Switcher (Design <-> Presentations) */}
        <div
          role="tablist"
          aria-label="Workspace studio switcher"
          className="inline-flex rounded-lg border border-[#242836] bg-[#131620] p-0.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={studioMode === 'design'}
            onClick={() => handleSwitchStudio('design')}
            className={cn(
              'inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors',
              studioMode === 'design'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-[#959CB0] hover:text-white',
            )}
          >
            <LayoutTemplate className="h-3.5 w-3.5" />
            <span>UI Design</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={studioMode === 'presentations'}
            onClick={() => handleSwitchStudio('presentations')}
            className={cn(
              'inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors',
              studioMode === 'presentations'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-[#959CB0] hover:text-white',
            )}
          >
            <Presentation className="h-3.5 w-3.5" />
            <span>Presentations</span>
          </button>
        </div>

        {/* Right: Undo/Redo, Collaborators, Share, Right Panel Toggle */}
        <div className="flex items-center gap-2">
          <div className="hidden items-center gap-0.5 rounded-lg border border-[#242836] bg-[#141720] p-0.5 sm:flex">
            <button
              type="button"
              disabled={!canUndo}
              onClick={handleUndo}
              title="Personal Undo (Ctrl+Z)"
              className="rounded p-1 text-[#CBD2E1] hover:bg-[#1E2230] disabled:opacity-35"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={!canRedo}
              onClick={handleRedo}
              title="Personal Redo (Ctrl+Y)"
              className="rounded p-1 text-[#CBD2E1] hover:bg-[#1E2230] disabled:opacity-35"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="hidden md:block">
            <AvatarStack collaborators={project.collaborators} maxVisible={4} />
          </div>

          <button
            type="button"
            onClick={handleShareWorkspace}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#282D3D] bg-[#151822] px-2.5 text-xs font-medium text-[#E2E6F0] hover:border-indigo-500/40 hover:bg-[#1A1E2B]"
          >
            <Share2 className="h-3.5 w-3.5 text-indigo-400" />
            <span className="hidden sm:inline">Share</span>
          </button>

          <button
            type="button"
            onClick={() => setRightPanelOpen((v) => !v)}
            title={rightPanelOpen ? 'Collapse right panel' : 'Open right panel'}
            className={cn(
              'inline-flex h-8 items-center gap-1.5 rounded-lg border px-2 text-xs font-medium transition-colors',
              rightPanelOpen
                ? 'border-indigo-500/40 bg-indigo-500/10 text-indigo-200'
                : 'border-[#282D3D] bg-[#151822] text-[#9CA3B8] hover:text-white',
            )}
          >
            {rightPanelOpen ? (
              <PanelRightClose className="h-3.5 w-3.5" />
            ) : (
              <PanelRightOpen className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </header>

      {/* Main Workspace Area: Active Studio + Right Properties/Discussion Panel */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {studioMode === 'design' ? (
          <DesignStudio
            elements={studioDoc.designElements}
            selectedIds={designSelectedIds}
            onSelectIds={setDesignSelectedIds}
            onChangeElements={handleChangeDesignElements}
            zoom={designZoom}
            onZoomChange={setDesignZoom}
            showCursors={showCursors}
            onToggleCursors={() => setShowCursors((v) => !v)}
            onSimulateCollaboratorEdit={handleSimulateCollaboratorEdit}
            fitTrigger={designFitTrigger}
          />
        ) : (
          <PresentationStudio
            projectName={project.name}
            slides={studioDoc.slides}
            activeSlideIndex={activeSlideIndex}
            onSelectSlideIndex={setActiveSlideIndex}
            selectedElementIds={slideSelectedIds}
            onSelectElementIds={setSlideSelectedIds}
            onChangeSlides={handleChangeSlides}
            designElements={studioDoc.designElements}
            zoom={slideZoom}
            onZoomChange={setSlideZoom}
            fitTrigger={slideFitTrigger}
            onStartPresent={() => setIsPresenting(true)}
            onExportSuccess={() =>
              pushToast({
                title: 'PowerPoint (.pptx) exported',
                description: `Downloaded ${studioDoc.slides.length} slides for "${project.name}".`,
                variant: 'success',
              })
            }
          />
        )}

        {/* Right Panel: Properties & Collapsible Team Discussions */}
        {rightPanelOpen && (
          <aside className="flex w-72 shrink-0 flex-col border-l border-[#212430] bg-[#0F1117]">
            <div className="grid grid-cols-2 border-b border-[#1E222E] p-1.5">
              <button
                type="button"
                onClick={() => setRightTab('properties')}
                className={cn(
                  'inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-colors',
                  rightTab === 'properties'
                    ? 'bg-[#1B1F2E] text-[#F1F3F9]'
                    : 'text-[#848C9F] hover:text-white',
                )}
              >
                <Sliders className="h-3.5 w-3.5 text-indigo-400" />
                <span>Properties</span>
              </button>
              <button
                type="button"
                onClick={() => setRightTab('chat')}
                className={cn(
                  'inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-colors',
                  rightTab === 'chat'
                    ? 'bg-[#1B1F2E] text-[#F1F3F9]'
                    : 'text-[#848C9F] hover:text-white',
                )}
              >
                <MessageSquare className="h-3.5 w-3.5 text-sky-400" />
                <span>Team Chat</span>
                <span className="rounded-full bg-[#24293A] px-1.5 py-0.2 font-mono text-[10px] text-[#CBD2E1]">
                  {studioDoc.messages.length}
                </span>
              </button>
            </div>

            {rightTab === 'properties' ? (
              <PropertiesPanel
                selectedElement={selectedElement}
                selectedCount={
                  studioMode === 'design'
                    ? designSelectedIds.length
                    : slideSelectedIds.length
                }
                onUpdate={handleUpdateSelected}
                onBringForward={() => handleReorderLayer('forward')}
                onSendBackward={() => handleReorderLayer('backward')}
                onDuplicate={handleDuplicateSelected}
                onDelete={handleDeleteSelected}
              />
            ) : (
              <TeamDiscussionPanel
                messages={studioDoc.messages}
                isOffline={isOffline}
                onSendMessage={handleSendMessage}
              />
            )}
          </aside>
        )}
      </div>

      {/* Bottom Performance & Sync Status Bar */}
      <PerformanceStatusBar
        objectCount={objectCount}
        collaboratorCount={project.collaborators.length}
        isOffline={isOffline}
        simulatedOffline={simulatedOffline}
        onToggleSimulatedOffline={handleToggleSimulatedOffline}
        syncState={syncState}
        pendingCount={pendingCount}
        zoom={studioMode === 'design' ? designZoom : slideZoom}
        onZoomChange={studioMode === 'design' ? setDesignZoom : setSlideZoom}
        onFitToScreen={() => {
          if (studioMode === 'design') {
            setDesignFitTrigger((t) => t + 1);
          } else {
            setSlideFitTrigger((t) => t + 1);
          }
        }}
        undoCount={
          studioMode === 'design' ? designUndo.length : slidesUndo.length
        }
        redoCount={
          studioMode === 'design' ? designRedo.length : slidesRedo.length
        }
      />

      {/* Full-Screen Presenter Mode */}
      {isPresenting && (
        <PresenterOverlay
          slides={studioDoc.slides}
          initialIndex={activeSlideIndex}
          designElements={studioDoc.designElements}
          onClose={() => setIsPresenting(false)}
        />
      )}

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) =>
          setToasts((prev) => prev.filter((item) => item.id !== id))
        }
      />
    </div>
  );
}
