import { Boxes, Image as ImageIcon, LayoutTemplate, Lock } from 'lucide-react';
import { ARCHITECTURE_PRESETS } from '../../services/studioStorage';
import type { DesignElement, SlideElement } from '../../types/studio';

interface SlideElementRendererProps {
  element: SlideElement;
  designElements: DesignElement[];
  isSelected: boolean;
  isEditing: boolean;
  readOnly?: boolean;
  onTextCommit?: (id: string, text: string, subtext?: string) => void;
  onStopEditing?: () => void;
}

export function SlideElementRenderer({
  element,
  designElements,
  isSelected,
  isEditing,
  readOnly = false,
  onTextCommit,
  onStopEditing,
}: SlideElementRendererProps) {
  const textStyle: React.CSSProperties = {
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
    const pad = 14;
    const minX = Math.min(0, dx) - pad;
    const minY = Math.min(0, dy) - pad;
    const svgW = Math.abs(dx) + pad * 2;
    const svgH = Math.abs(dy) + pad * 2;
    const sx = -minX;
    const sy = -minY;
    const ex = dx - minX;
    const ey = dy - minY;
    const markerId = `sl-arrow-${element.id}-${readOnly ? 'ro' : 'ed'}`;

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
        <svg width={svgW} height={svgH} className="overflow-visible" aria-hidden="true">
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
          <line
            x1={sx}
            y1={sy}
            x2={ex}
            y2={ey}
            stroke="transparent"
            strokeWidth="14"
            className={readOnly ? undefined : 'pointer-events-auto cursor-move'}
          />
          <line
            x1={sx}
            y1={sy}
            x2={ex}
            y2={ey}
            stroke={element.strokeColor}
            strokeWidth={isSelected ? 3 : 2.2}
            markerEnd={element.arrowEnd !== false ? `url(#${markerId})` : undefined}
          />
        </svg>
      </div>
    );
  }

  return (
    <div
      className="relative h-full w-full overflow-hidden select-none"
      style={{
        backgroundColor: element.fillColor,
        borderColor: element.strokeColor,
        borderWidth: element.strokeColor === 'transparent' ? 0 : 1.5,
        borderStyle: 'solid',
        borderRadius: `${element.borderRadius}px`,
        opacity: element.opacity / 100,
      }}
    >
      {!readOnly && element.locked && (
        <span className="absolute top-1.5 right-1.5 z-10 rounded bg-black/45 p-0.5 text-amber-300">
          <Lock className="h-2.5 w-2.5" />
        </span>
      )}

      {/* Heading & Text */}
      {(element.kind === 'heading' || element.kind === 'text') && (
        <div className="flex h-full w-full items-start px-1 py-0.5">
          {isEditing && !readOnly ? (
            <textarea
              autoFocus
              defaultValue={element.text}
              onBlur={(e) => {
                onTextCommit?.(element.id, e.target.value);
                onStopEditing?.();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') onStopEditing?.();
              }}
              onMouseDown={(e) => e.stopPropagation()}
              className="h-full w-full resize-none bg-transparent leading-tight outline-none"
              style={textStyle}
            />
          ) : (
            <p className="w-full whitespace-pre-wrap leading-tight" style={textStyle}>
              {element.text}
            </p>
          )}
        </div>
      )}

      {/* Bullet List Card */}
      {element.kind === 'bullets' && (
        <div className="flex h-full flex-col justify-between p-4">
          <div className="space-y-2.5">
            {isEditing && !readOnly ? (
              <>
                <input
                  type="text"
                  autoFocus
                  defaultValue={element.text}
                  onBlur={(e) => {
                    onTextCommit?.(element.id, e.target.value, element.subtext);
                    onStopEditing?.();
                  }}
                  onMouseDown={(e) => e.stopPropagation()}
                  className="w-full border-b border-white/15 bg-transparent pb-1 font-semibold outline-none"
                  style={{ color: element.textColor, fontSize: `${element.fontSize + 2}px` }}
                />
                <textarea
                  defaultValue={element.subtext}
                  rows={5}
                  onBlur={(e) => {
                    onTextCommit?.(element.id, element.text, e.target.value);
                    onStopEditing?.();
                  }}
                  onMouseDown={(e) => e.stopPropagation()}
                  className="w-full resize-none bg-transparent leading-relaxed outline-none"
                  style={{ color: element.textColor, fontSize: `${element.fontSize}px` }}
                />
              </>
            ) : (
              <>
                <h4
                  className="font-semibold"
                  style={{ color: element.textColor, fontSize: `${element.fontSize + 2}px` }}
                >
                  {element.text}
                </h4>
                <div
                  className="space-y-1.5 whitespace-pre-wrap leading-relaxed opacity-85"
                  style={{ color: element.textColor, fontSize: `${element.fontSize}px` }}
                >
                  {element.subtext}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Shape / Container Card */}
      {element.kind === 'shape' && (
        <div className="flex h-full w-full items-center justify-center p-4">
          {isEditing && !readOnly ? (
            <textarea
              autoFocus
              defaultValue={element.text}
              onBlur={(e) => {
                onTextCommit?.(element.id, e.target.value);
                onStopEditing?.();
              }}
              onMouseDown={(e) => e.stopPropagation()}
              className="w-full resize-none bg-transparent text-center outline-none"
              style={textStyle}
            />
          ) : (
            <span className="whitespace-pre-wrap" style={textStyle}>
              {element.text}
            </span>
          )}
        </div>
      )}

      {/* Badge */}
      {element.kind === 'badge' && (
        <div className="flex h-full w-full items-center justify-center px-3">
          {isEditing && !readOnly ? (
            <input
              type="text"
              autoFocus
              defaultValue={element.text}
              onBlur={(e) => {
                onTextCommit?.(element.id, e.target.value);
                onStopEditing?.();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  onTextCommit?.(element.id, e.currentTarget.value);
                  onStopEditing?.();
                }
              }}
              onMouseDown={(e) => e.stopPropagation()}
              className="w-full bg-transparent text-center tracking-wider uppercase outline-none"
              style={textStyle}
            />
          ) : (
            <span className="truncate tracking-wider uppercase" style={textStyle}>
              {element.text}
            </span>
          )}
        </div>
      )}

      {/* Metric Card */}
      {element.kind === 'metric' && (
        <div className="flex h-full flex-col justify-between p-4">
          {isEditing && !readOnly ? (
            <input
              type="text"
              autoFocus
              defaultValue={element.text}
              onBlur={(e) => {
                onTextCommit?.(element.id, e.target.value, element.subtext);
                onStopEditing?.();
              }}
              onMouseDown={(e) => e.stopPropagation()}
              className="w-full bg-transparent outline-none"
              style={textStyle}
            />
          ) : (
            <p className="truncate leading-none" style={textStyle}>
              {element.text}
            </p>
          )}
          <p
            className="text-xs font-medium opacity-75"
            style={{ color: element.textColor }}
          >
            {element.subtext}
          </p>
        </div>
      )}

      {/* Image Placeholder */}
      {element.kind === 'image' && (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[linear-gradient(135deg,rgba(99,102,241,0.12),rgba(14,165,233,0.08))] p-4 text-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-white/5">
            <ImageIcon className="h-5 w-5 text-indigo-300" />
          </div>
          {isEditing && !readOnly ? (
            <input
              type="text"
              autoFocus
              defaultValue={element.text}
              onBlur={(e) => {
                onTextCommit?.(element.id, e.target.value, element.subtext);
                onStopEditing?.();
              }}
              onMouseDown={(e) => e.stopPropagation()}
              className="w-full bg-transparent text-center outline-none"
              style={textStyle}
            />
          ) : (
            <span style={textStyle}>{element.text}</span>
          )}
          {element.subtext && (
            <span className="text-[11px] opacity-65" style={{ color: element.textColor }}>
              {element.subtext}
            </span>
          )}
        </div>
      )}

      {/* Embedded Live UI Design Frame */}
      {element.kind === 'design-embed' && (
        <DesignEmbedPreview
          element={element}
          designElements={designElements}
        />
      )}

      {/* Embedded Architecture Diagram */}
      {element.kind === 'arch-embed' && (
        <ArchitectureEmbedPreview element={element} />
      )}
    </div>
  );
}

function DesignEmbedPreview({
  element,
  designElements,
}: {
  element: SlideElement;
  designElements: DesignElement[];
}) {
  const frame =
    designElements.find((d) => d.id === element.embedRef?.frameId) ??
    designElements.find(
      (d) =>
        d.kind === 'desktop-frame' ||
        d.kind === 'mobile-frame' ||
        d.kind === 'tablet-frame',
    );

  // Elements inside the target frame
  const children = frame
    ? designElements.filter(
        (d) =>
          d.id !== frame.id &&
          d.kind !== 'connector' &&
          d.x >= frame.x - 12 &&
          d.y >= frame.y - 12 &&
          d.x + d.width <= frame.x + frame.width + 12 &&
          d.y + d.height <= frame.y + frame.height + 12,
      )
    : [];

  const frameW = frame?.width ?? 720;
  const frameH = frame?.height ?? 460;
  const frameX = frame?.x ?? 0;
  const frameY = frame?.y ?? 0;

  return (
    <div className="flex h-full w-full flex-col bg-[#0F131D]">
      <div className="flex h-8 shrink-0 items-center justify-between border-b border-white/10 bg-[#151A28] px-3">
        <span className="flex items-center gap-1.5 truncate text-[11px] font-semibold text-sky-300">
          <LayoutTemplate className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{frame?.text ?? element.text}</span>
        </span>
        <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[9px] font-medium text-sky-300">
          UI Design
        </span>
      </div>
      <div className="relative flex-1 overflow-hidden p-2">
        <div
          className="relative h-full w-full overflow-hidden rounded-lg border border-white/10 bg-[#111521]"
        >
          {children.length === 0 ? (
            <div className="flex h-full items-center justify-center text-[11px] text-[#7D859B]">
              Live preview updates from UI Design Studio
            </div>
          ) : (
            children.map((child) => {
              const leftPct = ((child.x - frameX) / frameW) * 100;
              const topPct = ((child.y - frameY) / frameH) * 100;
              const widthPct = (child.width / frameW) * 100;
              const heightPct = (child.height / frameH) * 100;

              return (
                <div
                  key={child.id}
                  style={{
                    left: `${leftPct}%`,
                    top: `${topPct}%`,
                    width: `${widthPct}%`,
                    height: `${heightPct}%`,
                    backgroundColor:
                      child.fillColor === 'transparent'
                        ? 'transparent'
                        : child.fillColor,
                    borderColor:
                      child.strokeColor === 'transparent'
                        ? 'transparent'
                        : child.strokeColor,
                    borderWidth: child.strokeColor === 'transparent' ? 0 : 1,
                    borderStyle: 'solid',
                    borderRadius: Math.max(2, child.borderRadius / 2),
                    color: child.textColor,
                  }}
                  className="absolute flex items-center overflow-hidden px-1.5 text-[8px] font-medium"
                >
                  <span className="truncate">{child.text}</span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

function ArchitectureEmbedPreview({ element }: { element: SlideElement }) {
  const preset =
    ARCHITECTURE_PRESETS.find((p) => p.id === element.embedRef?.presetId) ??
    ARCHITECTURE_PRESETS[0];

  const nodeColor: Record<string, string> = {
    gateway: '#6366F1',
    auth: '#F59E0B',
    service: '#38BDF8',
    cache: '#EC4899',
    database: '#10B981',
    external: '#94A3B8',
  };

  return (
    <div className="flex h-full w-full flex-col bg-[#0F131D]">
      <div className="flex h-8 shrink-0 items-center justify-between border-b border-white/10 bg-[#151A28] px-3">
        <span className="flex items-center gap-1.5 truncate text-[11px] font-semibold text-indigo-300">
          <Boxes className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{preset.title}</span>
        </span>
        <span className="rounded bg-indigo-500/15 px-1.5 py-0.5 text-[9px] font-medium text-indigo-300">
          Architecture
        </span>
      </div>
      <div className="relative flex-1 p-2">
        <svg viewBox="0 0 480 250" className="h-full w-full" aria-hidden="true">
          <defs>
            <marker
              id={`arch-m-${element.id}`}
              markerWidth="7"
              markerHeight="7"
              refX="6"
              refY="3.5"
              orient="auto"
            >
              <path d="M0,0 L7,3.5 L0,7 Z" fill="#818CF8" />
            </marker>
          </defs>
          {preset.edges.map((edge, idx) => {
            const from = preset.nodes.find((n) => n.id === edge.from);
            const to = preset.nodes.find((n) => n.id === edge.to);
            if (!from || !to) return null;
            const x1 = from.x + 104;
            const y1 = from.y + 24;
            const x2 = to.x;
            const y2 = to.y + 24;
            return (
              <g key={idx}>
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="#6366F1"
                  strokeOpacity="0.7"
                  strokeWidth="2"
                  markerEnd={`url(#arch-m-${element.id})`}
                />
                {edge.label && (
                  <text
                    x={(x1 + x2) / 2}
                    y={(y1 + y2) / 2 - 6}
                    textAnchor="middle"
                    fill="#A5B4FC"
                    fontSize="10"
                    fontFamily="Inter, sans-serif"
                  >
                    {edge.label}
                  </text>
                )}
              </g>
            );
          })}
          {preset.nodes.map((node) => {
            const accent = nodeColor[node.kind] ?? '#6366F1';
            return (
              <g key={node.id} transform={`translate(${node.x}, ${node.y})`}>
                <rect
                  width="104"
                  height="48"
                  rx="8"
                  fill="#171C2B"
                  stroke={accent}
                  strokeWidth="1.5"
                />
                <text
                  x="52"
                  y="22"
                  textAnchor="middle"
                  fill="#F1F3F9"
                  fontSize="11"
                  fontWeight="600"
                  fontFamily="Inter, sans-serif"
                >
                  {node.label}
                </text>
                <text
                  x="52"
                  y="37"
                  textAnchor="middle"
                  fill={accent}
                  fontSize="9"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {node.kind.toUpperCase()}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
