import { Check, Copy, ExternalLink, Loader2, Users } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Modal } from '../components/ui/Modal';
import { ToastContainer, type ToastMessage } from '../components/ui/Toast';
import { InteractiveCanvas } from '../components/workspace/InteractiveCanvas';
import { WorkspaceLeftToolbar } from '../components/workspace/WorkspaceLeftToolbar';
import { WorkspaceRightPanel } from '../components/workspace/WorkspaceRightPanel';
import { WorkspaceStatusBar } from '../components/workspace/WorkspaceStatusBar';
import { WorkspaceTopBar } from '../components/workspace/WorkspaceTopBar';
import { useCanvasWorkspace } from '../hooks/useCanvasWorkspace';
import { projectService } from '../services/projectService';
import type { Project } from '../types';
import type { CanvasNodeKind, StudioMode } from '../types/canvas';

export function WorkspaceEditor() {
  const { projectId } = useParams<{ projectId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const studioParam = searchParams.get('studio');
  const initialStudio: StudioMode | undefined =
    studioParam === 'architecture' || studioParam === 'brainstorming'
      ? studioParam
      : undefined;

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
          setProject(fetched);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Unable to open project.',
          );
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

  const handleChangeStudioUrl = useCallback(
    (studio: StudioMode) => {
      setSearchParams({ studio }, { replace: true });
    },
    [setSearchParams],
  );

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0C10] text-xs text-[#9CA3B8]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-400" />
        <span>Loading DevStudio workspace...</span>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0C10] p-6">
        <div className="max-w-md rounded-xl border border-[#242836] bg-[#12141B] p-6 text-center">
          <p className="text-sm font-semibold text-[#F1F3F9]">
            {error ? 'Failed to load project' : 'Project not found'}
          </p>
          <p className="mt-1.5 text-xs text-[#9CA3B8]">
            {error ?? `No local project matches ID "${projectId}".`}
          </p>
          <Link
            to="/"
            className="mt-4 inline-flex h-8 items-center rounded-lg bg-indigo-600 px-3.5 text-xs font-medium text-white hover:bg-indigo-500"
          >
            Return to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <WorkspaceEditorContent
      key={project.id}
      project={project}
      initialStudio={initialStudio}
      onChangeStudioUrl={handleChangeStudioUrl}
    />
  );
}

interface WorkspaceEditorContentProps {
  project: Project;
  initialStudio?: StudioMode;
  onChangeStudioUrl: (studio: StudioMode) => void;
}

function WorkspaceEditorContent({
  project,
  initialStudio,
  onChangeStudioUrl,
}: WorkspaceEditorContentProps) {
  const [rightPanelOpen, setRightPanelOpen] = useState(true);
  const [shareOpen, setShareOpen] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const canvasSizeRef = useRef({ width: 960, height: 640 });

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `ws-toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const ws = useCanvasWorkspace(project, initialStudio);

  const selectedNodes = useMemo(() => {
    const set = new Set(ws.selectedNodeIds);
    return ws.activeBoard.nodes.filter((n) => set.has(n.id));
  }, [ws.activeBoard.nodes, ws.selectedNodeIds]);

  const selectedConnector = useMemo(() => {
    if (!ws.selectedConnectorId) return null;
    return (
      ws.activeBoard.connectors.find((c) => c.id === ws.selectedConnectorId) ??
      null
    );
  }, [ws.activeBoard.connectors, ws.selectedConnectorId]);

  const handleChangeStudio = useCallback(
    (studio: StudioMode) => {
      ws.setActiveStudio(studio);
      onChangeStudioUrl(studio);
    },
    [onChangeStudioUrl, ws],
  );

  const handleInsertNodeAtCenter = useCallback(
    (kind: CanvasNodeKind) => {
      const { width, height } = canvasSizeRef.current;
      const vp = ws.activeBoard.viewport;
      const centerX = (width / 2 - vp.panX) / vp.zoom - 95;
      const centerY = (height / 2 - vp.panY) / vp.zoom - 50;
      const jitter = (Math.random() - 0.5) * 48;
      ws.addNode(kind, centerX + jitter, centerY + jitter);
    },
    [ws],
  );

  const handleToggleOffline = useCallback(() => {
    const next = !ws.simulatedOffline;
    ws.setSimulatedOffline(next);
    pushToast({
      title: next ? 'Offline Mode Active' : 'Reconnected & Synced',
      description: next
        ? 'Edits and messages will queue locally and merge conflict-free upon reconnection.'
        : 'Pending local operations and chat messages synchronized.',
      variant: next ? 'info' : 'success',
    });
  }, [pushToast, ws]);

  const handleToggleTeamSim = useCallback(() => {
    const next = !ws.simulatingTeam;
    ws.setSimulatingTeam(next);
    pushToast({
      title: next
        ? 'Live Collaborator Simulation Active'
        : 'Collaborator Simulation Paused',
      description: next
        ? 'Elena & Marcus cursors are active. Try Ctrl+Z to verify Personal Undo never erases peer work.'
        : undefined,
      variant: 'info',
    });
  }, [pushToast, ws]);

  const handleExportJson = useCallback(() => {
    const payload = {
      project: { id: project.id, name: project.name },
      exportedAt: new Date().toISOString(),
      activeStudio: ws.activeStudio,
      board: ws.activeBoard,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.toLowerCase().replace(/\s+/g, '-')}-${ws.activeStudio}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({
      title: 'Exported Studio JSON',
      description: `Saved ${ws.activeBoard.nodes.length} nodes and ${ws.activeBoard.connectors.length} connectors.`,
      variant: 'success',
    });
  }, [project.id, project.name, pushToast, ws.activeBoard, ws.activeStudio]);

  const workspaceUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/workspace/${project.id}?studio=${ws.activeStudio}`
      : '';

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#090B10] text-[#F1F3F9]">
      <WorkspaceTopBar
        project={project}
        activeStudio={ws.activeStudio}
        onChangeStudio={handleChangeStudio}
        canUndo={ws.canUndo}
        canRedo={ws.canRedo}
        undoCount={ws.undoCount}
        onUndo={ws.undo}
        onRedo={ws.redo}
        isOnline={ws.isOnline}
        simulatedOffline={ws.simulatedOffline}
        onToggleSimulatedOffline={handleToggleOffline}
        simulatingTeam={ws.simulatingTeam}
        onToggleSimulatingTeam={handleToggleTeamSim}
        rightPanelOpen={rightPanelOpen}
        onToggleRightPanel={() => setRightPanelOpen((prev) => !prev)}
        onOpenShare={() => setShareOpen(true)}
        onExportJson={handleExportJson}
      />

      {/* Main 3-column Studio Workspace */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <WorkspaceLeftToolbar
          studio={ws.activeStudio}
          activeTool={ws.activeTool}
          onSelectTool={ws.setActiveTool}
          onInsertNode={handleInsertNodeAtCenter}
          onLoadPreset={(preset) => {
            ws.loadStarterTemplate(preset);
            pushToast({
              title: 'Starter blueprint loaded',
              description: `Updated ${ws.activeStudio} canvas.`,
              variant: 'success',
            });
          }}
        />

        <InteractiveCanvas
          studio={ws.activeStudio}
          nodes={ws.activeBoard.nodes}
          connectors={ws.activeBoard.connectors}
          viewport={ws.activeBoard.viewport}
          activeTool={ws.activeTool}
          selectedNodeIds={ws.selectedNodeIds}
          selectedConnectorId={ws.selectedConnectorId}
          snapToGrid={ws.snapToGrid}
          remoteCursors={ws.remoteCursors}
          onSetActiveTool={ws.setActiveTool}
          onSelectNodes={ws.setSelectedNodeIds}
          onSelectConnector={ws.setSelectedConnectorId}
          onViewportChange={ws.setViewport}
          onAddNode={(kind, x, y) => {
            ws.addNode(kind, x, y);
          }}
          onAddMindMapBranch={ws.addMindMapBranch}
          onPreviewTransforms={ws.previewNodeTransforms}
          onCommitSnapshots={ws.commitNodeSnapshots}
          onCommitEdit={(nodeId, title, body) =>
            ws.updateNodeFields(nodeId, { title, body }, 'Edit text')
          }
          onAddConnector={ws.addConnector}
          onUpdateConnectorLabel={(id, label) =>
            ws.updateConnectorFields(id, { label })
          }
          onDeleteSelection={ws.deleteSelection}
          onDuplicateSelection={ws.duplicateSelection}
          onUndo={ws.undo}
          onRedo={ws.redo}
          onBroadcastCursor={ws.broadcastCursor}
          canvasSizeRef={canvasSizeRef}
        />

        {rightPanelOpen && (
          <WorkspaceRightPanel
            studio={ws.activeStudio}
            selectedNodes={selectedNodes}
            selectedConnector={selectedConnector}
            messages={ws.workspace?.messages ?? []}
            isOnline={ws.isOnline}
            onUpdateNode={ws.updateNodeFields}
            onUpdateConnector={ws.updateConnectorFields}
            onDeleteSelection={ws.deleteSelection}
            onDuplicateSelection={ws.duplicateSelection}
            onChangeLayerOrder={ws.changeLayerOrder}
            onAddMindMapBranch={ws.addMindMapBranch}
            onSendMessage={ws.sendChatMessage}
            onFocusNode={(nodeId) =>
              ws.focusNode(
                nodeId,
                canvasSizeRef.current.width,
                canvasSizeRef.current.height,
              )
            }
          />
        )}
      </div>

      <WorkspaceStatusBar
        fps={ws.fps}
        frameTimeMs={ws.frameTimeMs}
        fpsHistory={ws.fpsHistory}
        nodeCount={ws.activeBoard.nodes.length}
        connectorCount={ws.activeBoard.connectors.length}
        collaboratorCount={
          project.collaborators.length + (ws.simulatingTeam ? 2 : 0)
        }
        syncLatencyMs={ws.syncLatencyMs}
        syncStatus={ws.syncStatus}
        pendingOpCount={ws.pendingOpCount}
        opLogCount={ws.opLogCount}
        zoom={ws.activeBoard.viewport.zoom}
        snapToGrid={ws.snapToGrid}
        onToggleSnapToGrid={() => ws.setSnapToGrid((prev) => !prev)}
        onZoomIn={() =>
          ws.setViewport((vp) => ({
            ...vp,
            zoom: Math.min(2.2, Number((vp.zoom + 0.12).toFixed(2))),
          }))
        }
        onZoomOut={() =>
          ws.setViewport((vp) => ({
            ...vp,
            zoom: Math.max(0.25, Number((vp.zoom - 0.12).toFixed(2))),
          }))
        }
        onResetZoom={() =>
          ws.setViewport((vp) => ({ ...vp, zoom: 1 }))
        }
        onFitToScreen={() =>
          ws.fitToScreen(
            canvasSizeRef.current.width,
            canvasSizeRef.current.height,
          )
        }
        onRunStressTest={() => {
          ws.runStressTest();
          pushToast({
            title: 'Added 120 stress-test objects',
            description: 'Inspect FPS & frame time in Performance Dashboard.',
            variant: 'info',
          });
        }}
      />

      {/* Share & Multi-Tab Live Collaboration Modal */}
      <Modal
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
        title="Collaborate & Share Workspace"
        description="Test real-time multi-tab sync locally via BroadcastChannel or share the studio link."
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-[11px] font-medium text-[#9CA3B8]">
              Workspace Studio URL
            </label>
            <div className="mt-1.5 flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={workspaceUrl}
                className="h-8 flex-1 rounded-lg border border-[#262A38] bg-[#0D0F16] px-2.5 font-mono text-[11px] text-[#CBD2E1] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(workspaceUrl);
                  setCopiedUrl(true);
                  window.setTimeout(() => setCopiedUrl(false), 1800);
                }}
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-indigo-600 px-3 text-xs font-medium text-white hover:bg-indigo-500"
              >
                {copiedUrl ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-[#232735] bg-[#10131C] p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-medium text-[#E5E8F0]">
                <Users className="h-4 w-4 text-indigo-400" />
                <span>Multi-Tab Real-Time Sync</span>
              </div>
              <a
                href={workspaceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-md border border-indigo-500/40 bg-indigo-500/15 px-2.5 py-1 text-[11px] font-medium text-indigo-200 hover:bg-indigo-500/25"
              >
                <span>Open 2nd Tab</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-[#8E96AB]">
              Opening this URL in a second browser tab activates live cursor
              tracking, CRDT conflict-free merging, and real-time team chat
              across tabs.
            </p>
          </div>
        </div>
      </Modal>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
