import { Lock, Plus } from 'lucide-react';
import { memo, useEffect, useRef, useState } from 'react';
import { COLOR_PALETTE, isArchKind } from '../../data/studioPresets';
import type {
  CanvasNode,
  CanvasTool,
  PortSide,
  RequirementPriority,
  RequirementStatus,
} from '../../types/canvas';
import { cn } from '../../utils/format';
import { getArchComponentIcon } from './canvasUtils';

interface CanvasNodeItemProps {
  node: CanvasNode;
  isSelected: boolean;
  isSingleSelected: boolean;
  activeTool: CanvasTool;
  isConnectingTarget: boolean;
  onPointerDownNode: (e: React.PointerEvent, node: CanvasNode) => void;
  onStartConnector: (
    e: React.PointerEvent,
    nodeId: string,
    port: PortSide,
  ) => void;
  onCompleteConnector: (nodeId: string, port: PortSide) => void;
  onStartResize: (
    e: React.PointerEvent,
    node: CanvasNode,
    corner: 'nw' | 'ne' | 'sw' | 'se',
  ) => void;
  onCommitEdit: (nodeId: string, title: string, body: string) => void;
  onAddMindMapBranch?: (parentId: string) => void;
}

const PRIORITY_CLASSES: Record<RequirementPriority, string> = {
  P0: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  P1: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  P2: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
};

const STATUS_LABELS: Record<RequirementStatus, string> = {
  idea: 'Idea',
  planned: 'Planned',
  'in-progress': 'In Progress',
  done: 'Done',
};

const STATUS_CLASSES: Record<RequirementStatus, string> = {
  idea: 'border-slate-500/35 bg-slate-500/15 text-slate-300',
  planned: 'border-indigo-500/35 bg-indigo-500/15 text-indigo-300',
  'in-progress': 'border-amber-500/35 bg-amber-500/15 text-amber-300',
  done: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300',
};

const PORTS: Array<{ side: PortSide; posClass: string }> = [
  { side: 'top', posClass: '-top-1.5 left-1/2 -translate-x-1/2' },
  { side: 'right', posClass: 'top-1/2 -right-1.5 -translate-y-1/2' },
  { side: 'bottom', posClass: '-bottom-1.5 left-1/2 -translate-x-1/2' },
  { side: 'left', posClass: 'top-1/2 -left-1.5 -translate-y-1/2' },
];

export const CanvasNodeItem = memo(function CanvasNodeItem({
  node,
  isSelected,
  isSingleSelected,
  activeTool,
  isConnectingTarget,
  onPointerDownNode,
  onStartConnector,
  onCompleteConnector,
  onStartResize,
  onCommitEdit,
  onAddMindMapBranch,
}: CanvasNodeItemProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(node.title);
  const [draftBody, setDraftBody] = useState(node.body);
  const titleInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isEditing) {
      setDraftTitle(node.title);
      setDraftBody(node.body);
    }
  }, [isEditing, node.title, node.body]);

  useEffect(() => {
    if (isEditing) {
      titleInputRef.current?.focus();
      titleInputRef.current?.select();
    }
  }, [isEditing]);

  const finishEdit = () => {
    setIsEditing(false);
    const cleanTitle = draftTitle.trim() || node.title;
    const cleanBody = draftBody.trim();
    if (cleanTitle !== node.title || cleanBody !== node.body) {
      onCommitEdit(node.id, cleanTitle, cleanBody);
    }
  };

  const palette = COLOR_PALETTE[node.color] ?? COLOR_PALETTE.indigo;
  const isContainer = node.kind === 'frame' || node.kind === 'vpc-zone';
  const isMindMap =
    node.kind === 'mindmap-root' || node.kind === 'mindmap-node';
  const isArch = isArchKind(node.kind);
  const ArchIcon = isArchKind(node.kind)
    ? getArchComponentIcon(node.kind)
    : null;

  const showPorts =
    !isEditing &&
    (isSelected || activeTool === 'connector' || isConnectingTarget);

  const renderInlineEditor = (compact = false) => (
    <div
      className="flex h-full w-full flex-col gap-1.5 p-2"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <input
        ref={titleInputRef}
        type="text"
        value={draftTitle}
        onChange={(e) => setDraftTitle(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            finishEdit();
          } else if (e.key === 'Escape') {
            setIsEditing(false);
            setDraftTitle(node.title);
            setDraftBody(node.body);
          }
        }}
        className="w-full rounded border border-indigo-400/60 bg-[#0B0D14]/90 px-2 py-1 text-xs font-semibold text-[#F1F3F9] focus:outline-none"
      />
      {!compact && (
        <textarea
          value={draftBody}
          onChange={(e) => setDraftBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setIsEditing(false);
              setDraftTitle(node.title);
              setDraftBody(node.body);
            } else if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
              e.preventDefault();
              finishEdit();
            }
          }}
          onBlur={finishEdit}
          rows={2}
          className="w-full flex-1 resize-none rounded border border-[#343A50] bg-[#0B0D14]/85 px-2 py-1 text-[11px] leading-snug text-[#CBD2E1] focus:border-indigo-400 focus:outline-none"
        />
      )}
      <div className="flex items-center justify-end gap-1">
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            finishEdit();
          }}
          className="rounded bg-indigo-600 px-2 py-0.5 text-[10px] font-medium text-white hover:bg-indigo-500"
        >
          Save
        </button>
      </div>
    </div>
  );

  const renderBodyContent = () => {
    if (isEditing) {
      return renderInlineEditor(
        node.kind === 'flow-terminal' || node.kind === 'text',
      );
    }

    // 1. Frame / VPC Zone container
    if (isContainer) {
      return (
        <div className="flex h-full flex-col justify-between p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: palette.hex }}
              />
              <span className="text-xs font-semibold tracking-tight text-[#E8ECF5]">
                {node.title}
              </span>
              {node.techStack && (
                <span className="rounded border border-[#2D3346] bg-[#141722]/90 px-1.5 py-0.5 font-mono text-[10px] text-[#9CA3B8]">
                  {node.techStack}
                </span>
              )}
            </div>
            {node.endpoint && (
              <span className="font-mono text-[10px] text-[#7D859A]">
                {node.endpoint}
              </span>
            )}
          </div>
          {node.body && (
            <p className="text-[11px] text-[#7D859A]">{node.body}</p>
          )}
        </div>
      );
    }

    // 2. Flowchart Decision Diamond
    if (node.kind === 'flow-decision') {
      return (
        <div className="relative flex h-full w-full items-center justify-center p-4 text-center">
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <polygon
              points="50,3 97,50 50,97 3,50"
              fill={palette.cardBg}
              stroke={isSelected ? '#818CF8' : palette.cardBorder}
              strokeWidth={isSelected ? '3' : '2'}
            />
          </svg>
          <div className="relative z-10 px-3">
            <p className="line-clamp-2 text-xs font-semibold text-[#F1F3F9]">
              {node.title}
            </p>
            {node.body && (
              <p className="mt-0.5 line-clamp-1 text-[10px] text-[#9CA3B8]">
                {node.body}
              </p>
            )}
          </div>
        </div>
      );
    }

    // 3. Architecture Engineering Component
    if (isArch && ArchIcon) {
      return (
        <div className="flex h-full flex-col justify-between p-3">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <div
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border"
                  style={{
                    backgroundColor: palette.badgeBg,
                    borderColor: palette.cardBorder,
                    color: palette.accentText,
                  }}
                >
                  <ArchIcon className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold tracking-tight text-[#F1F3F9]">
                    {node.title}
                  </p>
                  {node.tier && (
                    <span
                      className="text-[10px] font-medium"
                      style={{ color: palette.accentText }}
                    >
                      {node.tier}
                    </span>
                  )}
                </div>
              </div>
              {node.replicas && (
                <span className="shrink-0 rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[9px] text-emerald-300">
                  {node.replicas}
                </span>
              )}
            </div>

            {node.body && (
              <p className="mt-2 line-clamp-2 text-[11px] leading-snug text-[#9CA3B8]">
                {node.body}
              </p>
            )}
          </div>

          {(node.techStack || node.endpoint) && (
            <div className="mt-2 flex items-center justify-between gap-1.5 border-t border-white/[0.06] pt-1.5">
              {node.techStack ? (
                <span className="truncate rounded bg-[#0E1017]/80 px-1.5 py-0.5 text-[10px] font-medium text-[#CBD2E1]">
                  {node.techStack}
                </span>
              ) : (
                <span />
              )}
              {node.endpoint && (
                <span className="truncate font-mono text-[10px] text-[#7D859A]">
                  {node.endpoint}
                </span>
              )}
            </div>
          )}
        </div>
      );
    }

    // 4. Requirement Card
    if (node.kind === 'requirement') {
      const priority = node.priority ?? 'P1';
      const status = node.status ?? 'planned';
      return (
        <div className="flex h-full flex-col justify-between p-3">
          <div>
            <div className="flex items-center justify-between gap-1.5">
              <span
                className={cn(
                  'rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold',
                  PRIORITY_CLASSES[priority],
                )}
              >
                {priority}
              </span>
              <span
                className={cn(
                  'rounded border px-1.5 py-0.5 text-[10px] font-medium',
                  STATUS_CLASSES[status],
                )}
              >
                {STATUS_LABELS[status]}
              </span>
            </div>
            <p className="mt-2 line-clamp-1 text-xs font-semibold text-[#F1F3F9]">
              {node.title}
            </p>
            {node.body && (
              <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[#9CA3B8]">
                {node.body}
              </p>
            )}
          </div>
        </div>
      );
    }

    // 5. Sticky Note
    if (node.kind === 'sticky') {
      return (
        <div className="flex h-full flex-col justify-between p-3">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span
                className="text-[10px] font-semibold uppercase tracking-wider"
                style={{ color: palette.accentText }}
              >
                {node.tag || 'Sticky Note'}
              </span>
              <span
                className="h-2 w-2 rounded-full opacity-80"
                style={{ backgroundColor: palette.hex }}
              />
            </div>
            <p className="mt-1.5 line-clamp-2 text-xs font-semibold text-[#F5F7FC]">
              {node.title}
            </p>
            {node.body && (
              <p className="mt-1 line-clamp-4 text-[11px] leading-relaxed text-[#CBD2E1]/90">
                {node.body}
              </p>
            )}
          </div>
        </div>
      );
    }

    // 6. Text annotation
    if (node.kind === 'text') {
      return (
        <div className="flex h-full flex-col justify-center px-2.5 py-1.5">
          <p className="text-sm font-semibold tracking-tight text-[#F1F3F9]">
            {node.title}
          </p>
          {node.body && (
            <p className="mt-0.5 text-xs text-[#9CA3B8]">{node.body}</p>
          )}
        </div>
      );
    }

    // 7. Mind map & Flowchart Terminal / Process
    return (
      <div
        className={cn(
          'flex h-full flex-col justify-center px-3.5 py-2',
          node.kind === 'flow-terminal' && 'items-center text-center',
        )}
      >
        <p
          className={cn(
            'line-clamp-1 font-semibold tracking-tight text-[#F1F3F9]',
            node.kind === 'mindmap-root' ? 'text-[13px]' : 'text-xs',
          )}
        >
          {node.title}
        </p>
        {node.body && (
          <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-[#9CA3B8]">
            {node.body}
          </p>
        )}
      </div>
    );
  };

  const containerStyle: React.CSSProperties =
    node.kind === 'flow-decision'
      ? {
          left: node.x,
          top: node.y,
          width: node.width,
          height: node.height,
          zIndex: node.zIndex,
        }
      : node.kind === 'text'
        ? {
            left: node.x,
            top: node.y,
            width: node.width,
            height: node.height,
            zIndex: node.zIndex,
            backgroundColor: isSelected
              ? 'rgba(22, 25, 36, 0.7)'
              : 'transparent',
            borderColor: isSelected ? '#6366F1' : 'transparent',
          }
        : isContainer
          ? {
              left: node.x,
              top: node.y,
              width: node.width,
              height: node.height,
              zIndex: node.zIndex,
              backgroundColor: 'rgba(15, 18, 28, 0.45)',
              borderColor: isSelected ? '#818CF8' : palette.cardBorder,
            }
          : {
              left: node.x,
              top: node.y,
              width: node.width,
              height: node.height,
              zIndex: node.zIndex,
              backgroundColor:
                node.kind === 'sticky' ? palette.stickyBg : palette.cardBg,
              borderColor: isSelected
                ? '#818CF8'
                : node.kind === 'sticky'
                  ? palette.stickyBorder
                  : palette.cardBorder,
            };

  return (
    <div
      data-node-id={node.id}
      style={containerStyle}
      onPointerDown={(e) => {
        if (isEditing) return;
        onPointerDownNode(e, node);
      }}
      onDoubleClick={(e) => {
        if (node.locked) return;
        e.stopPropagation();
        setIsEditing(true);
      }}
      className={cn(
        'group/node absolute select-none transition-shadow duration-75',
        node.kind === 'flow-decision'
          ? 'bg-transparent'
          : node.kind === 'flow-terminal'
            ? 'rounded-full border-[1.5px] shadow-lg shadow-black/35'
            : isContainer
              ? 'rounded-xl border border-dashed'
              : node.kind === 'sticky'
                ? 'rounded-lg border shadow-xl shadow-black/40'
                : 'rounded-xl border shadow-lg shadow-black/35',
        isSelected &&
          node.kind !== 'flow-decision' &&
          'ring-2 ring-indigo-500/80 ring-offset-1 ring-offset-[#0B0C10]',
        isConnectingTarget &&
          'ring-2 ring-emerald-400/80',
        activeTool === 'pan'
          ? 'cursor-grab'
          : activeTool === 'connector'
            ? 'cursor-crosshair'
            : node.locked
              ? 'cursor-default'
              : 'cursor-move',
      )}
    >
      {renderBodyContent()}

      {/* Lock indicator */}
      {node.locked && (
        <span
          title="Locked"
          className="absolute -top-2 -right-2 flex h-5 w-5 items-center justify-center rounded-full border border-[#31364A] bg-[#161923] text-[#9CA3B8]"
        >
          <Lock className="h-2.5 w-2.5" />
        </span>
      )}

      {/* Mind Map quick branch button */}
      {isMindMap && isSingleSelected && !isEditing && onAddMindMapBranch && (
        <button
          type="button"
          title="Add Mind Map Branch (Tab)"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onAddMindMapBranch(node.id);
          }}
          className="absolute top-1/2 -right-8 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full border border-indigo-400/50 bg-indigo-600 text-white shadow-md transition-transform hover:scale-110 hover:bg-indigo-500"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      )}

      {/* 4 Connection Ports */}
      {PORTS.map((port) => (
        <button
          key={port.side}
          type="button"
          aria-label={`Connect from ${port.side}`}
          onPointerDown={(e) => {
            e.stopPropagation();
            onStartConnector(e, node.id, port.side);
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            onCompleteConnector(node.id, port.side);
          }}
          className={cn(
            'absolute z-20 h-3 w-3 rounded-full border border-[#0B0C10] bg-indigo-400 shadow-sm transition-all',
            port.posClass,
            showPorts
              ? 'scale-100 opacity-95 hover:scale-125 hover:bg-emerald-400'
              : 'pointer-events-none scale-75 opacity-0 group-hover/node:pointer-events-auto group-hover/node:scale-100 group-hover/node:opacity-90',
          )}
        />
      ))}

      {/* 4 Corner Resize Handles (when single selected & unlocked) */}
      {isSingleSelected && !node.locked && !isEditing && (
        <>
          {(
            [
              { corner: 'nw', cls: '-top-1.5 -left-1.5 cursor-nwse-resize' },
              { corner: 'ne', cls: '-top-1.5 -right-1.5 cursor-nesw-resize' },
              { corner: 'sw', cls: '-bottom-1.5 -left-1.5 cursor-nesw-resize' },
              { corner: 'se', cls: '-bottom-1.5 -right-1.5 cursor-nwse-resize' },
            ] as const
          ).map((handle) => (
            <div
              key={handle.corner}
              onPointerDown={(e) => {
                e.stopPropagation();
                onStartResize(e, node, handle.corner);
              }}
              className={cn(
                'absolute z-30 h-2.5 w-2.5 rounded-xs border border-indigo-300 bg-[#0B0C10] shadow-xs',
                handle.cls,
              )}
            />
          ))}
        </>
      )}
    </div>
  );
});
