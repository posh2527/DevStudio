import {
  Activity,
  CheckCircle2,
  CloudOff,
  Maximize2,
  Minus,
  Plus,
  RefreshCw,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { cn } from '../../utils/format';

interface PerformanceStatusBarProps {
  objectCount: number;
  collaboratorCount: number;
  isOffline: boolean;
  simulatedOffline: boolean;
  onToggleSimulatedOffline: () => void;
  syncState: 'synced' | 'syncing' | 'offline-saved';
  pendingCount: number;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  onFitToScreen: () => void;
  undoCount: number;
  redoCount: number;
}

export function PerformanceStatusBar({
  objectCount,
  collaboratorCount,
  isOffline,
  simulatedOffline,
  onToggleSimulatedOffline,
  syncState,
  pendingCount,
  zoom,
  onZoomChange,
  onFitToScreen,
  undoCount,
  redoCount,
}: PerformanceStatusBarProps) {
  const [fps, setFps] = useState(60);
  const [latencyMs, setLatencyMs] = useState(18);
  const [perfOpen, setPerfOpen] = useState(false);
  const perfRef = useRef<HTMLDivElement>(null);

  // Measure real requestAnimationFrame FPS
  useEffect(() => {
    let frames = 0;
    let lastTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      frames += 1;
      const elapsed = now - lastTime;
      if (elapsed >= 1000) {
        setFps(Math.min(144, Math.round((frames * 1000) / elapsed)));
        frames = 0;
        lastTime = now;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  // Periodic lightweight latency simulation when online
  useEffect(() => {
    if (isOffline) return;
    const timer = window.setInterval(() => {
      setLatencyMs(Math.round(14 + Math.random() * 14));
    }, 2600);
    return () => window.clearInterval(timer);
  }, [isOffline]);

  useEffect(() => {
    if (!perfOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (perfRef.current && !perfRef.current.contains(e.target as Node)) {
        setPerfOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [perfOpen]);

  return (
    <footer className="relative z-20 flex h-9 shrink-0 items-center justify-between border-t border-[#212430] bg-[#0D0F15] px-3 text-[11px] text-[#9CA3B8]">
      {/* Left: Live Performance & Sync Telemetry */}
      <div className="flex items-center gap-3">
        <div className="relative" ref={perfRef}>
          <button
            type="button"
            onClick={() => setPerfOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#232735] bg-[#131620] px-2 py-0.5 font-mono text-[11px] text-[#E2E6F0] hover:border-indigo-500/40"
          >
            <Activity
              className={cn(
                'h-3 w-3',
                fps >= 50 ? 'text-emerald-400' : 'text-amber-400',
              )}
            />
            <span>{fps} FPS</span>
          </button>

          {perfOpen && (
            <div className="absolute bottom-8 left-0 z-40 w-72 rounded-xl border border-[#2A2F40] bg-[#131620] p-3.5 shadow-2xl shadow-black/75">
              <div className="flex items-center justify-between border-b border-[#222634] pb-2">
                <span className="text-xs font-semibold text-[#F1F3F9]">
                  Performance Dashboard
                </span>
                <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
                  60 FPS Target
                </span>
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px]">
                <div className="rounded-lg border border-[#202432] bg-[#0F1119] p-2">
                  <p className="text-[10px] text-[#7A8299]">Render Rate</p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-emerald-300">
                    {fps} FPS
                  </p>
                </div>
                <div className="rounded-lg border border-[#202432] bg-[#0F1119] p-2">
                  <p className="text-[10px] text-[#7A8299]">Canvas Objects</p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-[#F1F3F9]">
                    {objectCount}
                  </p>
                </div>
                <div className="rounded-lg border border-[#202432] bg-[#0F1119] p-2">
                  <p className="text-[10px] text-[#7A8299]">Sync Latency</p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-sky-300">
                    {isOffline ? 'Offline' : `${latencyMs} ms`}
                  </p>
                </div>
                <div className="rounded-lg border border-[#202432] bg-[#0F1119] p-2">
                  <p className="text-[10px] text-[#7A8299]">Personal Undo</p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-indigo-300">
                    {undoCount} / {redoCount}
                  </p>
                </div>
              </div>
              <p className="mt-2.5 text-[10px] leading-relaxed text-[#7E869C]">
                Local auto-save is active. Pending offline edits:{' '}
                <span className="font-mono text-[#CBD2E1]">{pendingCount}</span>.
              </p>
            </div>
          )}
        </div>

        <span className="hidden font-mono sm:inline">
          Objects: <strong className="text-[#E5E8F0]">{objectCount}</strong>
        </span>

        <span className="hidden items-center gap-1 md:inline-flex">
          <Users className="h-3 w-3 text-indigo-400" />
          <span>{collaboratorCount} active</span>
        </span>

        {!isOffline && (
          <span className="hidden font-mono text-[#848C9F] lg:inline">
            {latencyMs}ms
          </span>
        )}
      </div>

      {/* Center: Sync Status + Offline Simulator */}
      <div className="flex items-center gap-2">
        <div
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-medium',
            isOffline
              ? 'border-amber-500/35 bg-amber-500/10 text-amber-200'
              : syncState === 'syncing'
                ? 'border-indigo-500/35 bg-indigo-500/10 text-indigo-200'
                : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
          )}
        >
          {isOffline ? (
            <>
              <CloudOff className="h-3 w-3" />
              <span>
                Saved locally
                {pendingCount > 0 ? ` (${pendingCount} queued)` : ''}
              </span>
            </>
          ) : syncState === 'syncing' ? (
            <>
              <RefreshCw className="h-3 w-3 animate-spin" />
              <span>Syncing changes...</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="h-3 w-3" />
              <span>Synced</span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleSimulatedOffline}
          title="Toggle simulated offline mode to test offline-first saving and reconnect sync"
          className={cn(
            'hidden items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-medium transition-colors sm:inline-flex',
            simulatedOffline
              ? 'border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
              : 'border-[#252938] bg-[#141720] text-[#9CA3B8] hover:text-white',
          )}
        >
          {simulatedOffline ? (
            <>
              <WifiOff className="h-3 w-3" />
              <span>Reconnect</span>
            </>
          ) : (
            <>
              <Wifi className="h-3 w-3 text-emerald-400" />
              <span>Test Offline</span>
            </>
          )}
        </button>
      </div>

      {/* Right: Zoom Controls */}
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() =>
            onZoomChange(
              Math.max(0.25, Math.round((zoom - 0.1) * 100) / 100),
            )
          }
          aria-label="Zoom out"
          className="rounded p-1 text-[#9CA3B8] hover:bg-[#1A1E2B] hover:text-white"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onZoomChange(1)}
          title="Reset zoom to 100%"
          className="min-w-[44px] rounded px-1.5 py-0.5 text-center font-mono text-[11px] text-[#E5E8F0] hover:bg-[#1A1E2B]"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          type="button"
          onClick={() =>
            onZoomChange(Math.min(2, Math.round((zoom + 0.1) * 100) / 100))
          }
          aria-label="Zoom in"
          className="rounded p-1 text-[#9CA3B8] hover:bg-[#1A1E2B] hover:text-white"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onFitToScreen}
          title="Fit to screen"
          className="ml-1 inline-flex items-center gap-1 rounded border border-[#252938] bg-[#141720] px-2 py-0.5 text-[10px] font-medium text-[#CBD2E1] hover:bg-[#1D212F]"
        >
          <Maximize2 className="h-3 w-3" />
          <span className="hidden md:inline">Fit</span>
        </button>
      </div>
    </footer>
  );
}
