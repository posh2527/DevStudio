import { Image as ImageIcon, Lock, Monitor, Smartphone, Tablet } from 'lucide-react';
import type { DesignElement } from '../../types/studio';
import { cn } from '../../utils/format';

interface DesignElementRendererProps {
  element: DesignElement;
  isSelected: boolean;
  isEditing: boolean;
  onTextCommit: (id: string, text: string, subtext?: string) => void;
  onStopEditing: () => void;
}

export function DesignElementRenderer({
  element,
  isSelected,
  isEditing,
  onTextCommit,
  onStopEditing,
}: DesignElementRendererProps) {
  const commonTextStyle: React.CSSProperties = {
    color: element.textColor,
    fontSize: `${element.fontSize}px`,
    fontWeight:
      element.fontWeight === 'bold'
        ? 700
        : element.fontWeight === 'semibold'
          ? 600
          : element.fontWeight === 'medium'
            ? 500
            : 400,
    textAlign: element.textAlign,
  };

  if (element.kind === 'connector') {
    const x2 = element.x2 ?? element.x + element.width;
    const y2 = element.y2 ?? element.y;
    const dx = x2 - element.x;
    const dy = y2 - element.y;
    const pad = 16;
    const minX = Math.min(0, dx) - pad;
    const minY = Math.min(0, dy) - pad;
    const svgW = Math.abs(dx) + pad * 2;
    const svgH = Math.abs(dy) + pad * 2;
    const sx = -minX;
    const sy = -minY;
    const ex = dx - minX;
    const ey = dy - minY;
    const mx = (sx + ex) / 2;
    const my = (sy + ey) / 2;
    const markerId = `arrow-${element.id}`;

    return (
      <div
        className="pointer-events-none relative"
        style={{
          transform: `translate(${minX}px, ${minY}px)`,
          width: svgW,
          height: svgH,
          opacity: element.opacity / 100,
        }}
      >
        <svg
          width={svgW}
          height={svgH}
          className="overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <marker
              id={markerId}
              markerWidth="8"
              markerHeight="8"
              refX="6.5"
              refY="4"
              orient="auto"
            >
              <path d="M0,0 L8,4 L0,8 Z" fill={element.strokeColor} />
            </marker>
          </defs>
          {/* Invisible wider hit target */}
          <path
            d={`M ${sx} ${sy} C ${mx} ${sy}, ${mx} ${ey}, ${ex} ${ey}`}
            fill="none"
            stroke="transparent"
            strokeWidth="14"
            className="pointer-events-auto cursor-move"
          />
          <path
            d={`M ${sx} ${sy} C ${mx} ${sy}, ${mx} ${ey}, ${ex} ${ey}`}
            fill="none"
            stroke={element.strokeColor}
            strokeWidth={isSelected ? 2.5 : 2}
            markerEnd={element.arrowEnd !== false ? `url(#${markerId})` : undefined}
          />
        </svg>
        {element.text && (
          <div
            style={{
              left: mx,
              top: my - 11,
              color: element.textColor,
              fontSize: `${element.fontSize}px`,
            }}
            className="pointer-events-auto absolute -translate-x-1/2 rounded border border-[#2C3246] bg-[#141824] px-1.5 py-0.5 font-medium whitespace-nowrap shadow-sm"
          >
            {isEditing ? (
              <input
                type="text"
                autoFocus
                defaultValue={element.text}
                onBlur={(e) => {
                  onTextCommit(element.id, e.target.value);
                  onStopEditing();
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    onTextCommit(element.id, e.currentTarget.value);
                    onStopEditing();
                  } else if (e.key === 'Escape') {
                    onStopEditing();
                  }
                }}
                onMouseDown={(e) => e.stopPropagation()}
                className="w-24 bg-transparent text-center outline-none"
              />
            ) : (
              element.text
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className="relative h-full w-full overflow-hidden select-none"
      style={{
        backgroundColor: element.fillColor,
        borderColor: element.strokeColor,
        borderWidth:
          element.strokeColor === 'transparent'
            ? 0
            : element.kind === 'desktop-frame' ||
                element.kind === 'mobile-frame' ||
                element.kind === 'tablet-frame'
              ? 1.5
              : 1,
        borderStyle: 'solid',
        borderRadius: `${element.borderRadius}px`,
        opacity: element.opacity / 100,
      }}
    >
      {element.locked && (
        <span
          title="Locked"
          className="absolute top-1.5 right-1.5 z-10 rounded bg-black/40 p-0.5 text-amber-300"
        >
          <Lock className="h-2.5 w-2.5" />
        </span>
      )}

      {/* Desktop Frame */}
      {element.kind === 'desktop-frame' && (
        <div className="flex h-full flex-col">
          <div className="flex h-7 shrink-0 items-center justify-between border-b border-white/10 bg-[#181C29] px-3">
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-rose-400/75" />
              <span className="h-2 w-2 rounded-full bg-amber-400/75" />
              <span className="h-2 w-2 rounded-full bg-emerald-400/75" />
            </div>
            <div className="flex items-center gap-1.5 rounded bg-[#0F121B] px-2.5 py-0.5 text-[10px] text-[#8E96AB]">
              <Monitor className="h-2.5 w-2.5" />
              <span className="truncate">{element.text}</span>
            </div>
            <div className="w-10" />
          </div>
          <div className="flex-1 bg-[radial-gradient(#23283A_1px,transparent_1px)] [background-size:16px_16px] opacity-35" />
        </div>
      )}

      {/* Mobile Frame */}
      {element.kind === 'mobile-frame' && (
        <div className="flex h-full flex-col">
          <div className="flex h-7 shrink-0 items-center justify-between border-b border-white/10 bg-[#171B28] px-4">
            <span className="font-mono text-[9px] text-[#8E96AB]">9:41</span>
            <div className="h-2.5 w-16 rounded-full bg-[#090B10]" />
            <Smartphone className="h-2.5 w-2.5 text-[#8E96AB]" />
          </div>
          <div className="flex-1" />
          <div className="flex h-5 shrink-0 items-center justify-center">
            <div className="h-1 w-20 rounded-full bg-white/20" />
          </div>
        </div>
      )}

      {/* Tablet Frame */}
      {element.kind === 'tablet-frame' && (
        <div className="flex h-full flex-col">
          <div className="flex h-6 shrink-0 items-center justify-between border-b border-white/10 bg-[#171B28] px-3">
            <Tablet className="h-3 w-3 text-[#8E96AB]" />
            <span className="text-[10px] text-[#8E96AB]">{element.text}</span>
            <div className="h-1.5 w-1.5 rounded-full bg-slate-500" />
          </div>
        </div>
      )}

      {/* Navigation Bar */}
      {element.kind === 'navbar' && (
        <div className="flex h-full items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <span className="h-3.5 w-3.5 rounded bg-indigo-500" />
            {isEditing ? (
              <input
                type="text"
                autoFocus
                defaultValue={element.text}
                onBlur={(e) => {
                  onTextCommit(element.id, e.target.value, element.subtext);
                  onStopEditing();
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    onTextCommit(
                      element.id,
                      e.currentTarget.value,
                      element.subtext,
                    );
                    onStopEditing();
                  } else if (e.key === 'Escape') {
                    onStopEditing();
                  }
                }}
                onMouseDown={(e) => e.stopPropagation()}
                className="w-32 bg-transparent outline-none"
                style={commonTextStyle}
              />
            ) : (
              <span style={commonTextStyle}>{element.text}</span>
            )}
          </div>
          <div className="flex items-center gap-4 text-[11px] text-[#9CA3B8]">
            {(element.subtext || 'Home   Features   Docs')
              .split(/\s{2,}/)
              .map((item, i) => (
                <span key={i} className={i === 0 ? 'text-indigo-300' : ''}>
                  {item}
                </span>
              ))}
          </div>
          <div className="h-5 w-5 rounded-full bg-indigo-500/30 ring-1 ring-indigo-400/50" />
        </div>
      )}

      {/* Button */}
      {element.kind === 'button' && (
        <div className="flex h-full w-full items-center justify-center px-3">
          {isEditing ? (
            <input
              type="text"
              autoFocus
              defaultValue={element.text}
              onBlur={(e) => {
                onTextCommit(element.id, e.target.value);
                onStopEditing();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  onTextCommit(element.id, e.currentTarget.value);
                  onStopEditing();
                } else if (e.key === 'Escape') {
                  onStopEditing();
                }
              }}
              onMouseDown={(e) => e.stopPropagation()}
              className="w-full bg-transparent text-center outline-none"
              style={commonTextStyle}
            />
          ) : (
            <span className="truncate" style={commonTextStyle}>
              {element.text}
            </span>
          )}
        </div>
      )}

      {/* Input Field */}
      {element.kind === 'input' && (
        <div className="flex h-full flex-col justify-between p-2">
          {isEditing ? (
            <input
              type="text"
              autoFocus
              defaultValue={element.text}
              onBlur={(e) => {
                onTextCommit(element.id, e.target.value, element.subtext);
                onStopEditing();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  onTextCommit(
                    element.id,
                    e.currentTarget.value,
                    element.subtext,
                  );
                  onStopEditing();
                } else if (e.key === 'Escape') {
                  onStopEditing();
                }
              }}
              onMouseDown={(e) => e.stopPropagation()}
              className="bg-transparent text-[11px] outline-none"
              style={{ color: element.textColor }}
            />
          ) : (
            <span
              className="text-[11px] font-medium"
              style={{ color: element.textColor }}
            >
              {element.text}
            </span>
          )}
          <div className="flex h-7 items-center rounded border border-white/10 bg-black/25 px-2.5 text-[11px] text-[#7D859B]">
            {element.subtext || 'Enter value...'}
          </div>
        </div>
      )}

      {/* Card */}
      {element.kind === 'card' && (
        <div className="flex h-full flex-col justify-between p-3.5">
          <div>
            {isEditing ? (
              <textarea
                autoFocus
                defaultValue={element.text}
                rows={2}
                onBlur={(e) => {
                  onTextCommit(element.id, e.target.value, element.subtext);
                  onStopEditing();
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') onStopEditing();
                }}
                onMouseDown={(e) => e.stopPropagation()}
                className="w-full resize-none bg-transparent outline-none"
                style={commonTextStyle}
              />
            ) : (
              <p className="truncate" style={commonTextStyle}>
                {element.text}
              </p>
            )}
            <p className="mt-1.5 line-clamp-3 text-[11px] leading-relaxed text-[#949DB3]">
              {element.subtext}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-12 rounded-full bg-indigo-500/70" />
            <span className="h-1.5 w-8 rounded-full bg-white/15" />
          </div>
        </div>
      )}

      {/* Text Block */}
      {element.kind === 'text' && (
        <div className="flex h-full w-full items-center px-1">
          {isEditing ? (
            <textarea
              autoFocus
              defaultValue={element.text}
              onBlur={(e) => {
                onTextCommit(element.id, e.target.value);
                onStopEditing();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') onStopEditing();
              }}
              onMouseDown={(e) => e.stopPropagation()}
              className="h-full w-full resize-none bg-transparent outline-none"
              style={commonTextStyle}
            />
          ) : (
            <p className="w-full leading-snug" style={commonTextStyle}>
              {element.text}
            </p>
          )}
        </div>
      )}

      {/* Image Placeholder */}
      {element.kind === 'image' && (
        <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-[linear-gradient(135deg,rgba(99,102,241,0.08),rgba(14,165,233,0.06))] p-3 text-center">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5">
            <ImageIcon className="h-4 w-4 text-indigo-300" />
          </div>
          {isEditing ? (
            <input
              type="text"
              autoFocus
              defaultValue={element.text}
              onBlur={(e) => {
                onTextCommit(element.id, e.target.value, element.subtext);
                onStopEditing();
              }}
              onMouseDown={(e) => e.stopPropagation()}
              className="w-full bg-transparent text-center outline-none"
              style={commonTextStyle}
            />
          ) : (
            <span className="text-xs font-medium" style={{ color: element.textColor }}>
              {element.text}
            </span>
          )}
          {element.subtext && (
            <span className="text-[10px] text-[#788096]">{element.subtext}</span>
          )}
        </div>
      )}

      {/* Badge */}
      {element.kind === 'badge' && (
        <div className="flex h-full w-full items-center justify-center px-2.5">
          {isEditing ? (
            <input
              type="text"
              autoFocus
              defaultValue={element.text}
              onBlur={(e) => {
                onTextCommit(element.id, e.target.value);
                onStopEditing();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  onTextCommit(element.id, e.currentTarget.value);
                  onStopEditing();
                }
              }}
              onMouseDown={(e) => e.stopPropagation()}
              className="w-full bg-transparent text-center outline-none"
              style={commonTextStyle}
            />
          ) : (
            <span className="truncate" style={commonTextStyle}>
              {element.text}
            </span>
          )}
        </div>
      )}

      {/* Toggle Switch */}
      {element.kind === 'toggle' && (
        <div className="flex h-full items-center justify-between px-3">
          {isEditing ? (
            <input
              type="text"
              autoFocus
              defaultValue={element.text}
              onBlur={(e) => {
                onTextCommit(element.id, e.target.value);
                onStopEditing();
              }}
              onMouseDown={(e) => e.stopPropagation()}
              className="w-full bg-transparent outline-none"
              style={commonTextStyle}
            />
          ) : (
            <span className="truncate pr-2" style={commonTextStyle}>
              {element.text}
            </span>
          )}
          <div
            className={cn(
              'flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors',
              element.checked !== false ? 'bg-indigo-500 justify-end' : 'bg-slate-600 justify-start',
            )}
          >
            <span className="h-4 w-4 rounded-full bg-white shadow-sm" />
          </div>
        </div>
      )}

      {/* Avatar Row */}
      {element.kind === 'avatar-row' && (
        <div className="flex h-full items-center gap-2.5 px-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-500/80 text-[11px] font-semibold text-white">
            {(element.text || 'US')
              .split(' ')
              .slice(0, 2)
              .map((s) => s[0])
              .join('')
              .toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            {isEditing ? (
              <input
                type="text"
                autoFocus
                defaultValue={element.text}
                onBlur={(e) => {
                  onTextCommit(element.id, e.target.value, element.subtext);
                  onStopEditing();
                }}
                onMouseDown={(e) => e.stopPropagation()}
                className="w-full bg-transparent outline-none"
                style={commonTextStyle}
              />
            ) : (
              <p className="truncate" style={commonTextStyle}>
                {element.text}
              </p>
            )}
            <p className="truncate text-[10px] text-[#8892AA]">
              {element.subtext}
            </p>
          </div>
        </div>
      )}

      {/* Chart Widget */}
      {element.kind === 'chart' && (
        <div className="flex h-full flex-col justify-between p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate" style={commonTextStyle}>
              {element.text}
            </span>
            <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300">
              {element.subtext}
            </span>
          </div>
          <div className="flex h-20 items-end gap-2 pt-2">
            {[38, 62, 48, 76, 58, 88, 72, 95].map((pct, idx) => (
              <div
                key={idx}
                className="flex-1 rounded-t bg-indigo-500/70"
                style={{
                  height: `${pct}%`,
                  opacity: 0.55 + idx * 0.05,
                }}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
