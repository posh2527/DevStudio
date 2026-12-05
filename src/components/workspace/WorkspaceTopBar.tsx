import {
  ArrowLeft,
  Boxes,
  Download,
  LayoutTemplate,
  Lightbulb,
  PanelRightClose,
  PanelRightOpen,
  Presentation,
  Radio,
  Redo2,
  Share2,
  Undo2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Project } from '../../types';
import type { StudioMode } from '../../types/canvas';
import { cn } from '../../utils/format';
import { AvatarStack } from '../ui/AvatarStack';
import { DevStudioLogo } from '../ui/Logo';

export type WorkspaceModule =
  | 'brainstorming'
  | 'architecture'
  | 'ui-wireframe'
  | 'presentation';

interface WorkspaceTopBarProps {
  project: Project;
  activeStudio: StudioMode;
  onChangeStudio: (studio: StudioMode) => void;
  activeModule?: WorkspaceModule;
  onSelectModule?: (module: WorkspaceModule) => void;
  canUndo: boolean;
  canRedo: boolean;
  undoCount: number;
  onUndo: () => void;
  onRedo: () => void;
  isOnline: boolean;
  simulatedOffline: boolean;
  onToggleSimulatedOffline: () => void;
  simulatingTeam: boolean;
  onToggleSimulatingTeam: () => void;
  rightPanelOpen: boolean;
  onToggleRightPanel: () => void;
  onOpenShare: () => void;
  onExportJson: () => void;
}

export function WorkspaceTopBar({
  project,
  activeStudio,
  onChangeStudio,
  activeModule,
  onSelectModule,
  canUndo,
  canRedo,
  undoCount,
  onUndo,
  onRedo,
  isOnline,
  simulatedOffline,
  onToggleSimulatedOffline,
  simulatingTeam,
  onToggleSimulatingTeam,
  rightPanelOpen,
  onToggleRightPanel,
  onOpenShare,
  onExportJson,
}: WorkspaceTopBarProps) {
  return (
    <header className="z-30 flex h-13 shrink-0 items-center justify-between gap-3 border-b border-[#212533] bg-[#0F1117] px-3 sm:px-4">
      {/* Left: Back + Brand + Project Name */}
      <div className="flex min-w-0 items-center gap-2.5">
        <Link
          to="/"
          title="Back to Dashboard"
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#262A38] bg-[#151822] px-2.5 text-xs font-medium text-[#CBD2E1] transition-colors hover:border-[#343A4E] hover:bg-[#1B1F2C] hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Dashboard</span>
        </Link>

        <div className="hidden h-4 w-px bg-[#242836] sm:block" />

        <div className="flex min-w-0 items-center gap-2">
          <DevStudioLogo className="hidden h-5 w-5 shrink-0 sm:block" />
          <div className="min-w-0">
            <h1 className="truncate text-xs font-semibold text-[#F1F3F9] sm:text-[13px]">
              {project.name}
            </h1>
          </div>
        </div>
      </div>

      {/* Center: Studio Switcher */}
      <div
        role="tablist"
        aria-label="Design studio switcher"
        className="flex items-center rounded-lg border border-[#252938] bg-[#141720] p-0.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={(activeModule ?? activeStudio) === 'brainstorming'}
          onClick={() =>
            onSelectModule
              ? onSelectModule('brainstorming')
              : onChangeStudio('brainstorming')
          }
          className={cn(
            'inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors',
            (activeModule ?? activeStudio) === 'brainstorming'
              ? 'bg-amber-500/15 text-amber-200 shadow-[inset_0_0_0_1px_rgba(245,158,11,0.35)]'
              : 'text-[#8F96AB] hover:text-[#E2E6F0]',
          )}
        >
          <Lightbulb className="h-3.5 w-3.5" />
          <span>Brainstorm</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={(activeModule ?? activeStudio) === 'architecture'}
          onClick={() =>
            onSelectModule
              ? onSelectModule('architecture')
              : onChangeStudio('architecture')
          }
          className={cn(
            'inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors',
            (activeModule ?? activeStudio) === 'architecture'
              ? 'bg-indigo-500/20 text-indigo-200 shadow-[inset_0_0_0_1px_rgba(99,102,241,0.4)]'
              : 'text-[#8F96AB] hover:text-[#E2E6F0]',
          )}
        >
          <Boxes className="h-3.5 w-3.5" />
          <span>Architecture</span>
        </button>

        {onSelectModule && (
          <>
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
          </>
        )}
      </div>

      {/* Right: Undo/Redo, Live Team Sim, Offline Toggle, Collaborators, Share, Panel */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        {/* Personal Undo / Redo */}
        <div className="hidden items-center rounded-lg border border-[#242836] bg-[#141720] p-0.5 md:flex">
          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            title={`Personal Undo (Ctrl+Z) — ${undoCount} personal action(s)`}
            className="flex h-6.5 w-7 items-center justify-center rounded text-[#CBD2E1] transition-colors hover:bg-[#1E2230] disabled:cursor-not-allowed disabled:opacity-35"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            title="Personal Redo (Ctrl+Shift+Z)"
            className="flex h-6.5 w-7 items-center justify-center rounded text-[#CBD2E1] transition-colors hover:bg-[#1E2230] disabled:cursor-not-allowed disabled:opacity-35"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Live Team Simulation Toggle */}
        <button
          type="button"
          onClick={onToggleSimulatingTeam}
          title="Toggle simulated live collaborator cursors and concurrent edits"
          className={cn(
            'hidden h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-medium transition-colors lg:inline-flex',
            simulatingTeam
              ? 'border-violet-500/45 bg-violet-500/15 text-violet-200'
              : 'border-[#262A38] bg-[#151822] text-[#9CA3B8] hover:border-[#343A4E] hover:text-white',
          )}
        >
          <Radio
            className={cn(
              'h-3 w-3',
              simulatingTeam && 'animate-pulse text-violet-400',
            )}
          />
          <span>{simulatingTeam ? 'Live Team On' : 'Sim Team'}</span>
        </button>

        {/* Offline-First Test Toggle */}
        <button
          type="button"
          onClick={onToggleSimulatedOffline}
          title={
            simulatedOffline
              ? 'Simulated Offline active — click to reconnect and sync'
              : 'Click to simulate offline mode & test queued sync'
          }
          className={cn(
            'inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-medium transition-colors',
            isOnline
              ? 'border-[#262A38] bg-[#151822] text-[#9CA3B8] hover:border-[#343A4E] hover:text-white'
              : 'border-amber-500/45 bg-amber-500/15 text-amber-200',
          )}
        >
          {isOnline ? (
            <>
              <Wifi className="h-3.5 w-3.5 text-emerald-400" />
              <span className="hidden xl:inline">Online</span>
            </>
          ) : (
            <>
              <WifiOff className="h-3.5 w-3.5 text-amber-400" />
              <span className="hidden sm:inline">
                {simulatedOffline ? 'Offline Sim' : 'Offline'}
              </span>
            </>
          )}
        </button>

        <div className="hidden xl:block">
          <AvatarStack collaborators={project.collaborators} maxVisible={3} />
        </div>

        <button
          type="button"
          onClick={onExportJson}
          title="Export workspace JSON"
          className="hidden h-8 items-center gap-1.5 rounded-lg border border-[#262A38] bg-[#151822] px-2.5 text-xs font-medium text-[#CBD2E1] transition-colors hover:border-[#343A4E] hover:bg-[#1B1F2C] sm:inline-flex"
        >
          <Download className="h-3.5 w-3.5" />
          <span className="hidden xl:inline">Export</span>
        </button>

        <button
          type="button"
          onClick={onOpenShare}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-indigo-600 px-2.5 text-xs font-medium text-white shadow-sm transition-colors hover:bg-indigo-500"
        >
          <Share2 className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Share</span>
        </button>

        <button
          type="button"
          onClick={onToggleRightPanel}
          title={rightPanelOpen ? 'Hide side panel' : 'Show side panel'}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#262A38] bg-[#151822] text-[#9CA3B8] transition-colors hover:border-[#343A4E] hover:text-white"
        >
          {rightPanelOpen ? (
            <PanelRightClose className="h-4 w-4" />
          ) : (
            <PanelRightOpen className="h-4 w-4" />
          )}
        </button>
      </div>
    </header>
  );
}
