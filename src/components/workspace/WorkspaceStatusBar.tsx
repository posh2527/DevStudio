import {
  Activity,
  CheckCircle2,
  CloudOff,
  Grid3X3,
  Layers,
  Maximize2,
  Minus,
  Plus,
  RefreshCw,
  Users,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import type { SyncStatus } from '../../types/canvas';
import { cn } from '../../utils/format';

interface WorkspaceStatusBarProps {
  fps: number;
  frameTimeMs: number;
  fpsHistory: number[];
  nodeCount: number;
  connectorCount: number;
  collaboratorCount: number;
  syncLatencyMs: number;
  syncStatus: SyncStatus;
  pendingOpCount: number;
  opLogCount: number;
  zoom: number;
  snapToGrid: boolean;
  onToggleSnapToGrid: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onFitToScreen: () => void;
  onRunStressTest: () => void;
}

export function WorkspaceStatusBar({
  fps,
  frameTimeMs,
  fpsHistory,
  nodeCount,
  connectorCount,
  collaboratorCount,
  syncLatencyMs,
  syncStatus,
  pendingOpCount,
  opLogCount,
  zoom,
  snapToGrid,
  onToggleSnapToGrid,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onFitToScreen,
  onRunStressTest,
}: WorkspaceStatusBarProps) {
  const [perfOpen, setPerfOpen] = useState(false);

  const fpsColor =
    fps >= 50
      ? 'text-emerald-400'
      : fps >= 30
        ? 'text-amber-400'
        : 'text-rose-400';

  return (
    <footer className="relative z-30 flex h-8 shrink-0 items-center justify-between border-t border-[#212533] bg-[#0D0F15] px-3 text-[11px] text-[#9CA3B8]">
      {/* Left: Performance Telemetry & Sync Status */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setPerfOpen((prev) => !prev)}
          title="Open Performance Dashboard"
          className={cn(
            'inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 font-mono transition-colors hover:bg-[#191D29]',
            perfOpen && 'bg-[#191D29] text-white',
          )}
        >
          <Activity className={cn('h-3 w-3', fpsColor)} />
          <span className={cn('font-semibold', fpsColor)}>{fps} FPS</span>
          <span className="hidden text-[#6B7387] sm:inline">
            ({frameTimeMs}ms)
          </span>
        </button>

        <span className="hidden h-3 w-px bg-[#232735] sm:block" />

        <span className="hidden items-center gap-1 sm:inline-flex">
          <Layers className="h-3 w-3 text-[#7D859A]" />
          <span>
            {nodeCount} nodes • {connectorCount} edges
          </span>
        </span>

        <span className="hidden h-3 w-px bg-[#232735] md:block" />

        <span className="hidden items-center gap-1 md:inline-flex">
          <Users className="h-3 w-3 text-[#7D859A]" />
          <span>{collaboratorCount} active</span>
        </span>

        <span className="h-3 w-px bg-[#232735]" />

        {/* Sync Status & Latency */}
        <div className="flex items-center gap-1.5">
          {syncStatus === 'offline' ? (
            <span className="inline-flex items-center gap-1 font-medium text-amber-300">
              <CloudOff className="h-3 w-3" />
              <span>
                Offline{pendingOpCount > 0 ? ` (${pendingOpCount} queued)` : ''}
              </span>
            </span>
          ) : syncStatus === 'syncing' ? (
            <span className="inline-flex items-center gap-1 font-medium text-indigo-300">
              <RefreshCw className="h-3 w-3 animate-spin" />
              <span>Syncing...</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-emerald-300">
              <CheckCircle2 className="h-3 w-3" />
              <span>Synced</span>
              <span className="hidden font-mono text-[#7D859A] sm:inline">
                • {syncLatencyMs}ms
              </span>
            </span>
          )}
        </div>
      </div>

      {/* Right: Snap & Zoom Controls */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onToggleSnapToGrid}
          title="Toggle 16px Snap-to-Grid"
          className={cn(
            'inline-flex h-6 items-center gap-1 rounded px-1.5 text-[10px] font-medium transition-colors',
            snapToGrid
              ? 'bg-indigo-500/15 text-indigo-300'
              : 'text-[#7D859A] hover:bg-[#191D29] hover:text-white',
          )}
        >
          <Grid3X3 className="h-3 w-3" />
          <span className="hidden sm:inline">Snap</span>
        </button>

        <span className="h-3 w-px bg-[#232735]" />

        <button
          type="button"
          onClick={onZoomOut}
          aria-label="Zoom out"
          className="flex h-6 w-6 items-center justify-center rounded hover:bg-[#191D29] hover:text-white"
        >
          <Minus className="h-3 w-3" />
        </button>

        <button
          type="button"
          onClick={onResetZoom}
          title="Reset zoom to 100%"
          className="min-w-[44px] rounded px-1 py-0.5 text-center font-mono text-[11px] text-[#E2E6F0] hover:bg-[#191D29]"
        >
          {Math.round(zoom * 100)}%
        </button>

        <button
          type="button"
          onClick={onZoomIn}
          aria-label="Zoom in"
          className="flex h-6 w-6 items-center justify-center rounded hover:bg-[#191D29] hover:text-white"
        >
          <Plus className="h-3 w-3" />
        </button>

        <button
          type="button"
          onClick={onFitToScreen}
          title="Fit all objects to screen"
          className="inline-flex h-6 items-center gap-1 rounded px-1.5 text-[11px] text-[#CBD2E1] hover:bg-[#191D29] hover:text-white"
        >
          <Maximize2 className="h-3 w-3" />
          <span className="hidden sm:inline">Fit</span>
        </button>
      </div>

      {/* Expandable Live Performance Dashboard Popover */}
      {perfOpen && (
        <div className="absolute bottom-10 left-3 z-50 w-80 rounded-xl border border-[#2B3042] bg-[#121520] p-4 shadow-2xl shadow-black/80">
          <div className="flex items-center justify-between border-b border-[#212533] pb-2.5">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-indigo-400" />
              <span className="text-xs font-semibold text-[#F1F3F9]">
                Performance Dashboard
              </span>
            </div>
            <span className={cn('font-mono text-xs font-bold', fpsColor)}>
              {fps} FPS
            </span>
          </div>

          {/* Live FPS Sparkline */}
          <div className="mt-3 flex h-12 items-end gap-1 rounded-lg border border-[#1E2230] bg-[#0B0D14] p-2">
            {fpsHistory.map((sample, idx) => {
              const pct = Math.min(100, Math.max(12, (sample / 65) * 100));
              return (
                <div
                  key={idx}
                  className={cn(
                    'flex-1 rounded-t-xs transition-all',
                    sample >= 50
                      ? 'bg-emerald-400/80'
                      : sample >= 30
                        ? 'bg-amber-400/80'
                        : 'bg-rose-400/80',
                  )}
                  style={{ height: `${pct}%` }}
                />
              );
            })}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
            <div className="rounded-lg border border-[#202432] bg-[#0E1018] p-2">
              <span className="text-[#7D859A]">Frame Time</span>
              <p className="mt-0.5 font-mono font-semibold text-[#E5E8F0]">
                {frameTimeMs} ms
              </p>
            </div>
            <div className="rounded-lg border border-[#202432] bg-[#0E1018] p-2">
              <span className="text-[#7D859A]">Total Objects</span>
              <p className="mt-0.5 font-mono font-semibold text-[#E5E8F0]">
                {nodeCount + connectorCount}
              </p>
            </div>
            <div className="rounded-lg border border-[#202432] bg-[#0E1018] p-2">
              <span className="text-[#7D859A]">Sync Latency</span>
              <p className="mt-0.5 font-mono font-semibold text-[#E5E8F0]">
                {syncStatus === 'offline' ? 'Offline' : `${syncLatencyMs} ms`}
              </p>
            </div>
            <div className="rounded-lg border border-[#202432] bg-[#0E1018] p-2">
              <span className="text-[#7D859A]">CRDT Ops / Outbox</span>
              <p className="mt-0.5 font-mono font-semibold text-[#E5E8F0]">
                {opLogCount} / {pendingOpCount}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onRunStressTest}
            className="mt-3 flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-indigo-500/35 bg-indigo-500/15 text-xs font-medium text-indigo-200 hover:bg-indigo-500/25"
          >
            <Zap className="h-3.5 w-3.5" />
            <span>Stress Test (+120 Canvas Objects)</span>
          </button>
        </div>
      )}
    </footer>
  );
}
