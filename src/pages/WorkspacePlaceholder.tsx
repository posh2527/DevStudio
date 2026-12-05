import { ArrowLeft, Loader2, Share2, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import * as Y from 'yjs';
import { useCollaboration } from '../collaboration';
import { DesignStudio } from '../components/studio/DesignStudio';
import { PresentationStudio } from '../components/studio/PresentationStudio';
import { InteractiveCanvas } from '../components/workspace/InteractiveCanvas';
import { PerformanceDiagnosticPanel } from '../components/workspace/PerformanceDiagnosticPanel';
import { WorkspaceLeftToolbar } from '../components/workspace/WorkspaceLeftToolbar';
import { WorkspaceRightPanel } from '../components/workspace/WorkspaceRightPanel';
import { WorkspaceStatusBar } from '../components/workspace/WorkspaceStatusBar';
import { WorkspaceTopBar } from '../components/workspace/WorkspaceTopBar';
import { useAuth } from '../context/AuthContext';
import { useCanvasWorkspace } from '../hooks/useCanvasWorkspace';
import { MOCK_CURRENT_USER } from '../mocks/dashboardData';
import { projectService } from '../services/projectService';
import {
  loadStudioDocument,
  saveStudioDocument,
} from '../services/studioStorage';
import type { Project, ProjectTemplate } from '../types';
import type { DesignElement, PresentationSlide } from '../types/studio';

function IntegratedDesignWorkspace({
  project,
  projectName,
  template,
}: {
  project: Project;
  projectName: string;
  template: ProjectTemplate;
}) {
  const { user } = useAuth();
  const activeUser = user ?? MOCK_CURRENT_USER;
  const collab = useCollaboration({
    projectId: project.id,
    userId: activeUser.id,
    username: activeUser.name,
    autoConnect: true,
  });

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
      if (typeof rawEls === 'string') {
        try {
          const parsed = JSON.parse(rawEls) as DesignElement[];
          setStudioData((prev) => ({ ...prev, designElements: parsed }));
        } catch {
          // ignore
        }
      }
      if (typeof rawSlides === 'string') {
        try {
          const parsed = JSON.parse(rawSlides) as PresentationSlide[];
          setStudioData((prev) => ({ ...prev, slides: parsed }));
        } catch {
          // ignore
        }
      }
    };

    applyRemote();
    boards.observeDeep(applyRemote);
    return () => boards.unobserveDeep(applyRemote);
  }, [collab.document, collab.sharedCollections]);

  const pushStudioUpdate = (
    nextElements: DesignElement[],
    nextSlides: PresentationSlide[],
  ) => {
    const next = {
      ...studioData,
      designElements: nextElements,
      slides: nextSlides,
      updatedAt: new Date().toISOString(),
    };
    setStudioData(next);
    saveStudioDocument(next);

    const doc = collab.document;
    const boards = collab.sharedCollections?.boards;
    if (doc && boards) {
      doc.transact(() => {
        let m = boards.get('__studio_state__');
        if (!m) {
          m = new Y.Map<unknown>();
          boards.set('__studio_state__', m);
        }
        m.set('designElements', JSON.stringify(nextElements));
        m.set('slides', JSON.stringify(nextSlides));
      });
    }
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#0B0C10] text-[#F1F3F9]">
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-[#212430] bg-[#0F1117] px-4">
        <div className="flex items-center gap-3">
          <Link
            to="/"
            className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[#262A38] bg-[#151822] px-2.5 text-xs font-medium text-[#CBD2E1] hover:bg-[#1B1F2C]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Dashboard
          </Link>
          <span className="text-sm font-semibold">{projectName}</span>
          <span className="rounded border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-[11px] text-indigo-300">
            {template === 'presentation' ? 'Presentation' : 'UI Wireframe'}
          </span>
          <span className="text-[11px] text-[#7D859A]">
            {collab.collaborators.length} online
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            const shareUrl = `${window.location.origin}/workspace/${project.id}`;
            void navigator.clipboard?.writeText(shareUrl);
            setShareToast(`Copied invite link: ${shareUrl}`);
            window.setTimeout(() => setShareToast(null), 3500);
          }}
          className="inline-flex h-7 items-center gap-1.5 rounded-md bg-indigo-600 px-3 text-xs font-medium text-white hover:bg-indigo-500"
        >
          <Share2 className="h-3.5 w-3.5" />
          Share
        </button>
      </header>

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {template === 'presentation' ? (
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
            onStartPresent={() => {}}
            onExportSuccess={() => {}}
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
    </div>
  );
}

function IntegratedWorkspace({ project }: { project: Project }) {
  const { user } = useAuth();
  const activeUser = user ?? MOCK_CURRENT_USER;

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

  // Sync both project name AND template through Y.Doc so teammates joining via link get the exact studio type & name
  useEffect(() => {
    const doc = collab.document;
    const boards = collab.sharedCollections?.boards;
    if (!doc || !boards) return;

    const metaKey = '__project_meta__';
    let metaMap = boards.get(metaKey);
    if (!metaMap && !project.name.startsWith('Shared Room (')) {
      doc.transact(() => {
        const m = boards.get(metaKey) ?? new Y.Map<unknown>();
        m.set('name', project.name);
        m.set('template', project.template);
        boards.set(metaKey, m);
      });
      metaMap = boards.get(metaKey);
    }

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
  }, [collab.document, collab.sharedCollections, project.name, project.template]);

  if (
    resolvedTemplate === 'ui-wireframe' ||
    resolvedTemplate === 'presentation'
  ) {
    return (
      <IntegratedDesignWorkspace
        project={project}
        projectName={displayProjectName}
        template={resolvedTemplate}
      />
    );
  }

  return (
    <IntegratedCanvasWorkspace
      project={{ ...project, name: displayProjectName, template: resolvedTemplate }}
      collab={collab}
      activeUserId={activeUser.id}
    />
  );
}

function IntegratedCanvasWorkspace({
  project,
  collab,
  activeUserId,
}: {
  project: Project;
  collab: ReturnType<typeof useCollaboration>;
  activeUserId: string;
}) {
  const ws = useCanvasWorkspace(
    project,
    project.template === 'architecture' ? 'architecture' : 'brainstorming',
  );
  const [rightPanelOpen, setRightPanelOpen] = useState(true);
  const [shareToast, setShareToast] = useState<string | null>(null);
  const [renderedCount, setRenderedCount] = useState(0);
  const canvasSizeRef = useRef({ width: 1100, height: 700 });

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

  const activeBoard = ws.activeBoard;
  const [remoteBoard, setRemoteBoard] = useState<{
    nodes: typeof activeBoard.nodes;
    connectors: typeof activeBoard.connectors;
  } | null>(null);
  const lastPushedRef = useRef<string>('');
  const isRemoteApplyRef = useRef(false);

  // Real-time Y.Doc sync for Brainstorming & Architecture boards (nodes + connectors)
  useEffect(() => {
    const doc = collab.document;
    const boards = collab.sharedCollections?.boards;
    if (!doc || !boards) return;

    const boardKey = `__canvas_board_${ws.activeStudio}__`;

    const readFromYjs = () => {
      const m = boards.get(boardKey);
      if (!m) {
        setRemoteBoard(null);
        return;
      }
      const rawNodes = m.get('nodes');
      const rawConnectors = m.get('connectors');
      if (typeof rawNodes === 'string' && typeof rawConnectors === 'string') {
        try {
          const parsedNodes = JSON.parse(rawNodes) as typeof activeBoard.nodes;
          const parsedConnectors = JSON.parse(
            rawConnectors,
          ) as typeof activeBoard.connectors;
          const serialized = `${rawNodes}|${rawConnectors}`;
          lastPushedRef.current = serialized;
          isRemoteApplyRef.current = true;
          setRemoteBoard({
            nodes: parsedNodes,
            connectors: parsedConnectors,
          });
        } catch {
          // ignore malformed JSON
        }
      }
    };

    readFromYjs();
    boards.observeDeep(readFromYjs);
    return () => boards.unobserveDeep(readFromYjs);
  }, [collab.document, collab.sharedCollections, ws.activeStudio]);

  // Push local board changes to Y.Doc so all teammates see every edit in real time
  useEffect(() => {
    const doc = collab.document;
    const boards = collab.sharedCollections?.boards;
    if (!doc || !boards) return;

    if (isRemoteApplyRef.current) {
      isRemoteApplyRef.current = false;
      return;
    }

    const rawNodes = JSON.stringify(activeBoard.nodes);
    const rawConnectors = JSON.stringify(activeBoard.connectors);
    const serialized = `${rawNodes}|${rawConnectors}`;
    if (serialized === lastPushedRef.current) return;

    // Avoid overwriting an existing remote board with an unedited starter board on first join
    const boardKey = `__canvas_board_${ws.activeStudio}__`;
    const existingRemote = boards.get(boardKey);
    if (existingRemote && !lastPushedRef.current) {
      return;
    }

    lastPushedRef.current = serialized;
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
    ws.activeStudio,
    activeBoard.nodes,
    activeBoard.connectors,
  ]);

  const syncedNodes = remoteBoard?.nodes ?? activeBoard.nodes;
  const syncedConnectors = remoteBoard?.connectors ?? activeBoard.connectors;
  const selectedNodes = syncedNodes.filter((n) =>
    ws.selectedNodeIds.includes(n.id),
  );
  const selectedConnector =
    syncedConnectors.find((c) => c.id === ws.selectedConnectorId) ?? null;

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(activeBoard, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.toLowerCase().replace(/\s+/g, '-')}-${ws.activeStudio}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#0B0C10] text-[#F1F3F9]">
      <WorkspaceTopBar
        project={project}
        activeStudio={ws.activeStudio}
        onChangeStudio={ws.setActiveStudio}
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
        simulatingTeam={false}
        onToggleSimulatingTeam={() => {}}
        rightPanelOpen={rightPanelOpen}
        onToggleRightPanel={() => setRightPanelOpen((v) => !v)}
        onOpenShare={() => {
          const shareUrl = `${window.location.origin}/workspace/${project.id}`;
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
            viewport={activeBoard.viewport}
            activeTool={ws.activeTool}
            selectedNodeIds={ws.selectedNodeIds}
            selectedConnectorId={ws.selectedConnectorId}
            snapToGrid={ws.snapToGrid}
            remoteCursors={realRemoteCursors}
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
            collaboratorCount={collab.collaborators.length}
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
        collaboratorCount={collab.collaborators.length}
        syncLatencyMs={ws.syncLatencyMs}
        syncStatus={
          collab.connectionStatus === 'connected' ? 'synced' : ws.syncStatus
        }
        pendingOpCount={ws.pendingOpCount}
        opLogCount={ws.opLogCount}
        zoom={activeBoard.viewport.zoom}
        snapToGrid={ws.snapToGrid}
        onToggleSnapToGrid={() => ws.setSnapToGrid((v) => !v)}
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
        onFitToScreen={() => ws.fitToScreen(1100, 700)}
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
