import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Crosshair,
  StickyNote,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  SLIDE_HEIGHT,
  SLIDE_THEMES,
  SLIDE_WIDTH,
} from '../../services/studioStorage';
import type { DesignElement, PresentationSlide } from '../../types/studio';
import { cn } from '../../utils/format';
import { SlideElementRenderer } from './SlideElementRenderer';

interface PresenterOverlayProps {
  slides: PresentationSlide[];
  initialIndex: number;
  designElements: DesignElement[];
  onClose: () => void;
}

export function PresenterOverlay({
  slides,
  initialIndex,
  designElements,
  onClose,
}: PresenterOverlayProps) {
  const [index, setIndex] = useState(() =>
    Math.min(Math.max(0, initialIndex), Math.max(0, slides.length - 1)),
  );
  const [showNotes, setShowNotes] = useState(false);
  const [laserEnabled, setLaserEnabled] = useState(false);
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [scale, setScale] = useState(1);

  const slide = slides[index] ?? slides[0];

  useEffect(() => {
    const elem = document.documentElement;
    if (elem.requestFullscreen) {
      elem.requestFullscreen().catch(() => {
        // Ignore if browser blocks automatic fullscreen
      });
    }
    return () => {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    };
  }, []);

  useEffect(() => {
    const updateScale = () => {
      const maxW = window.innerWidth - 64;
      const maxH = window.innerHeight - (showNotes ? 180 : 100);
      setScale(Math.max(0.25, Math.min(maxW / SLIDE_WIDTH, maxH / SLIDE_HEIGHT)));
    };
    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, [showNotes]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (
        e.key === 'ArrowRight' ||
        e.key === 'ArrowDown' ||
        e.key === ' '
      ) {
        e.preventDefault();
        setIndex((i) => Math.min(slides.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        setIndex((i) => Math.max(0, i - 1));
      } else if (e.key.toLowerCase() === 'n') {
        setShowNotes((v) => !v);
      } else if (e.key.toLowerCase() === 'l') {
        setLaserEnabled((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, slides.length]);

  if (!slide) return null;

  const theme = SLIDE_THEMES[slide.theme] ?? SLIDE_THEMES.midnight;
  const mins = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const secs = String(elapsedSec % 60).padStart(2, '0');

  return (
    <div
      className={cn(
        'fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#040508]',
        laserEnabled && 'cursor-none',
      )}
      onMouseMove={(e) => {
        if (laserEnabled) {
          setPointer({ x: e.clientX, y: e.clientY });
        }
      }}
    >
      {/* Top quick exit */}
      <div className="absolute top-4 right-5 z-20 flex items-center gap-2">
        <span className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 font-mono text-xs text-slate-300">
          <Clock className="h-3.5 w-3.5 text-indigo-400" />
          {mins}:{secs}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 text-xs font-medium text-white hover:bg-white/20"
        >
          <X className="h-3.5 w-3.5" />
          <span>Exit (Esc)</span>
        </button>
      </div>

      {/* 16:9 Scaled Stage */}
      <div className="flex flex-1 items-center justify-center p-6">
        <div
          className="relative overflow-hidden rounded-xl border border-white/10 shadow-2xl shadow-black/80"
          style={{
            width: SLIDE_WIDTH,
            height: SLIDE_HEIGHT,
            transform: `scale(${scale})`,
            transformOrigin: 'center center',
            backgroundColor: theme.bg,
          }}
          onClick={() => setIndex((i) => Math.min(slides.length - 1, i + 1))}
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
                  zIndex: el.zIndex,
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

      {/* Optional Speaker Notes Strip */}
      {showNotes && (
        <div className="mb-14 w-full max-w-3xl rounded-xl border border-[#282D3E] bg-[#10131C]/95 px-4 py-3 text-xs text-[#CBD2E1] shadow-xl">
          <p className="mb-1 text-[10px] font-semibold tracking-wider text-indigo-300 uppercase">
            Speaker Notes — {slide.title}
          </p>
          <p className="leading-relaxed">
            {slide.notes.trim() || 'No speaker notes for this slide.'}
          </p>
        </div>
      )}

      {/* Bottom HUD */}
      <div className="absolute bottom-4 z-20 flex items-center gap-2 rounded-full border border-[#292E40] bg-[#11141E]/95 px-3 py-1.5 shadow-2xl backdrop-blur-sm">
        <button
          type="button"
          disabled={index === 0}
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
          className="rounded-full p-1.5 text-slate-300 hover:bg-white/10 disabled:opacity-30"
          aria-label="Previous slide"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <span className="px-2 font-mono text-xs text-slate-200">
          {index + 1} / {slides.length}
        </span>

        <button
          type="button"
          disabled={index === slides.length - 1}
          onClick={() => setIndex((i) => Math.min(slides.length - 1, i + 1))}
          className="rounded-full p-1.5 text-slate-300 hover:bg-white/10 disabled:opacity-30"
          aria-label="Next slide"
        >
          <ChevronRight className="h-4 w-4" />
        </button>

        <div className="mx-1 h-4 w-px bg-white/15" />

        <button
          type="button"
          onClick={() => setShowNotes((v) => !v)}
          className={cn(
            'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors',
            showNotes
              ? 'bg-indigo-500/25 text-indigo-200'
              : 'text-slate-300 hover:bg-white/10',
          )}
        >
          <StickyNote className="h-3.5 w-3.5" />
          <span>Notes (N)</span>
        </button>

        <button
          type="button"
          onClick={() => setLaserEnabled((v) => !v)}
          className={cn(
            'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors',
            laserEnabled
              ? 'bg-rose-500/25 text-rose-200'
              : 'text-slate-300 hover:bg-white/10',
          )}
        >
          <Crosshair className="h-3.5 w-3.5" />
          <span>Laser (L)</span>
        </button>
      </div>

      {/* Laser pointer */}
      {laserEnabled && pointer && (
        <div
          className="pointer-events-none fixed z-50 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-rose-500 shadow-[0_0_16px_4px_rgba(244,63,94,0.85)]"
          style={{ left: pointer.x, top: pointer.y }}
        />
      )}
    </div>
  );
}
