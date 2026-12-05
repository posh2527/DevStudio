import { Activity, ChevronDown, ChevronUp, Database, Wifi } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ConnectionStatus } from '../../collaboration';

interface PerformanceDiagnosticPanelProps {
  totalObjects: number;
  renderedObjects: number;
  collaboratorCount: number;
  connectionStatus: ConnectionStatus;
  isSynced: boolean;
  isOfflineReady: boolean;
  storageError: string | null;
  undoCount: number;
  redoCount: number;
  updateCount: number;
  getEncodedSizeBytes: () => number;
}

export function PerformanceDiagnosticPanel({
  totalObjects,
  renderedObjects,
  collaboratorCount,
  connectionStatus,
  isSynced,
  isOfflineReady,
  storageError,
  undoCount,
  redoCount,
  updateCount,
  getEncodedSizeBytes,
}: PerformanceDiagnosticPanelProps) {
  const [expanded, setExpanded] = useState(false);
  const [fps, setFps] = useState(60);
  const [avgFps, setAvgFps] = useState(60);
  const [frameTimeMs, setFrameTimeMs] = useState(16.7);
  const [droppedFrames, setDroppedFrames] = useState(0);
  const [docBytes, setDocBytes] = useState(0);

  const samplesRef = useRef<number[]>([]);

  useEffect(() => {
    if (!expanded) return;

    let rafId = 0;
    let lastTime = performance.now();
    let frameCounter = 0;
    let accumMs = 0;

    const tick = (now: number) => {
      if (document.hidden) {
        lastTime = now;
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      const delta = now - lastTime;
      lastTime = now;
      if (delta > 0 && delta < 500) {
        frameCounter += 1;
        accumMs += delta;
        if (delta > 20) {
          setDroppedFrames((d) => d + 1);
        }

        if (accumMs >= 500) {
          const currentFps = Math.round((frameCounter * 1000) / accumMs);
          const avgFrame = accumMs / frameCounter;
          setFps(currentFps);
          setFrameTimeMs(Number(avgFrame.toFixed(1)));

          samplesRef.current = [...samplesRef.current.slice(-19), currentFps];
          const mean =
            samplesRef.current.reduce((a, b) => a + b, 0) /
            samplesRef.current.length;
          setAvgFps(Math.round(mean));
          setDocBytes(getEncodedSizeBytes());

          frameCounter = 0;
          accumMs = 0;
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    setDocBytes(getEncodedSizeBytes());
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [expanded, getEncodedSizeBytes]);

  return (
    <div className="pointer-events-auto absolute bottom-3 left-3 z-20 w-72 rounded-xl border border-[#262A38] bg-[#11131B]/95 text-xs shadow-2xl backdrop-blur-sm">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center justify-between px-3 py-2 text-left font-medium text-[#E2E6F0] hover:bg-[#171A25]"
      >
        <span className="flex items-center gap-2">
          <Activity className="h-3.5 w-3.5 text-indigo-400" />
          <span>Diagnostics</span>
          {expanded && (
            <span className="font-mono text-[10px] text-emerald-400">
              {fps} FPS
            </span>
          )}
        </span>
        {expanded ? (
          <ChevronDown className="h-3.5 w-3.5 text-[#7D859A]" />
        ) : (
          <ChevronUp className="h-3.5 w-3.5 text-[#7D859A]" />
        )}
      </button>

      {expanded && (
        <div className="space-y-2 border-t border-[#202431] px-3 py-2.5 text-[11px] text-[#9CA3B8]">
          <div className="grid grid-cols-2 gap-x-3 gap-y-1">
            <div className="flex justify-between">
              <span>Current FPS</span>
              <span className="font-mono text-[#F1F3F9]">{fps}</span>
            </div>
            <div className="flex justify-between">
              <span>Avg FPS</span>
              <span className="font-mono text-[#F1F3F9]">{avgFps}</span>
            </div>
            <div className="flex justify-between">
              <span>Frame Time</span>
              <span className="font-mono text-[#F1F3F9]">{frameTimeMs} ms</span>
            </div>
            <div className="flex justify-between">
              <span>Dropped (&gt;20ms)</span>
              <span className="font-mono text-[#F1F3F9]">{droppedFrames}</span>
            </div>
            <div className="flex justify-between">
              <span>Total Objects</span>
              <span className="font-mono text-[#F1F3F9]">{totalObjects}</span>
            </div>
            <div className="flex justify-between">
              <span>Rendered</span>
              <span className="font-mono text-indigo-300">
                {renderedObjects}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Collaborators</span>
              <span className="font-mono text-[#F1F3F9]">
                {collaboratorCount}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Y.Doc Size</span>
              <span className="font-mono text-[#F1F3F9]">
                {docBytes > 1024
                  ? `${(docBytes / 1024).toFixed(1)} KB`
                  : `${docBytes} B`}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Updates</span>
              <span className="font-mono text-[#F1F3F9]">{updateCount}</span>
            </div>
            <div className="flex justify-between">
              <span>Undo / Redo</span>
              <span className="font-mono text-[#F1F3F9]">
                {undoCount} / {redoCount}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-[#1D202C] pt-2 text-[10px]">
            <span className="inline-flex items-center gap-1">
              <Wifi className="h-3 w-3 text-indigo-400" />
              {connectionStatus} {isSynced ? '• synced' : ''}
            </span>
            <span className="inline-flex items-center gap-1">
              <Database className="h-3 w-3 text-emerald-400" />
              {storageError ? 'quota err' : isOfflineReady ? 'IDB ready' : 'IDB...'}
            </span>
          </div>
          {storageError && (
            <p className="rounded bg-rose-500/10 px-2 py-1 text-[10px] text-rose-300">
              {storageError}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
