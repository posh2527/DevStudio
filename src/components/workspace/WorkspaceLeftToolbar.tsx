import {
  ArrowUpRight,
  ChevronDown,
  Diamond,
  GitBranch,
  Hand,
  LayoutTemplate,
  ListChecks,
  MousePointer2,
  Search,
  Sparkles,
  Square,
  StickyNote,
  Type,
  Circle,
} from 'lucide-react';
import { useState } from 'react';
import {
  ARCH_CATALOG,
  BRAINSTORM_CATALOG,
  COLOR_PALETTE,
} from '../../data/studioPresets';
import type {
  BrainstormNodeKind,
  CanvasNodeKind,
  CanvasTool,
  StudioMode,
} from '../../types/canvas';
import { cn } from '../../utils/format';
import { getArchComponentIcon } from './canvasUtils';

interface WorkspaceLeftToolbarProps {
  studio: StudioMode;
  activeTool: CanvasTool;
  onSelectTool: (tool: CanvasTool) => void;
  onInsertNode: (kind: CanvasNodeKind) => void;
  onLoadPreset: (
    preset:
      | 'mindmap'
      | 'sprint'
      | 'userflow'
      | 'ecommerce'
      | 'event-pipeline'
      | 'auth-stack'
      | 'blank-arch',
  ) => void;
}

const BRAINSTORM_ICON_MAP: Record<BrainstormNodeKind, typeof StickyNote> = {
  sticky: StickyNote,
  'mindmap-root': Sparkles,
  'mindmap-node': GitBranch,
  requirement: ListChecks,
  'flow-terminal': Circle,
  'flow-process': Square,
  'flow-decision': Diamond,
  frame: LayoutTemplate,
  text: Type,
};

export function WorkspaceLeftToolbar({
  studio,
  activeTool,
  onSelectTool,
  onInsertNode,
  onLoadPreset,
}: WorkspaceLeftToolbarProps) {
  const [filterQuery, setFilterQuery] = useState('');
  const [presetsOpen, setPresetsOpen] = useState(false);

  const normalizedQuery = filterQuery.trim().toLowerCase();

  const brainstormCategories: Array<'Ideation' | 'Planning' | 'Flowchart'> = [
    'Ideation',
    'Planning',
    'Flowchart',
  ];

  const archCategories: Array<
    'Compute & Routing' | 'Data & Messaging' | 'Security & Edge' | 'Boundaries'
  > = [
    'Compute & Routing',
    'Data & Messaging',
    'Security & Edge',
    'Boundaries',
  ];

  return (
    <aside className="z-20 flex w-60 shrink-0 flex-col border-r border-[#212533] bg-[#0F1117]">
      {/* Core Canvas Tools */}
      <div className="border-b border-[#1E222E] p-2.5">
        <div className="grid grid-cols-3 gap-1 rounded-lg border border-[#242836] bg-[#131620] p-1">
          {(
            [
              { id: 'select', label: 'Select', key: 'V', icon: MousePointer2 },
              { id: 'pan', label: 'Pan', key: 'H', icon: Hand },
              { id: 'connector', label: 'Connect', key: 'C', icon: ArrowUpRight },
            ] as const
          ).map((tool) => {
            const Icon = tool.icon;
            const active = activeTool === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => onSelectTool(tool.id)}
                title={`${tool.label} (${tool.key})`}
                className={cn(
                  'flex flex-col items-center justify-center gap-0.5 rounded-md py-1.5 text-[10px] font-medium transition-colors',
                  active
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-[#8F96AB] hover:bg-[#1B1F2C] hover:text-[#E2E6F0]',
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tool.label}</span>
              </button>
            );
          })}
        </div>

        {/* Filter input */}
        <div className="relative mt-2.5">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3 w-3 -translate-y-1/2 text-[#6B7387]" />
          <input
            type="search"
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            placeholder={
              studio === 'architecture'
                ? 'Filter infra components...'
                : 'Filter brainstorm tools...'
            }
            className="h-7 w-full rounded-md border border-[#242836] bg-[#131620] pr-2 pl-7 text-[11px] text-[#E5E8F0] placeholder-[#656D82] focus:border-indigo-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Component / Shape Palette */}
      <div className="flex-1 space-y-4 overflow-y-auto p-2.5">
        {studio === 'brainstorming'
          ? brainstormCategories.map((category) => {
              const items = BRAINSTORM_CATALOG.filter(
                (item) =>
                  item.category === category &&
                  (!normalizedQuery ||
                    item.label.toLowerCase().includes(normalizedQuery) ||
                    item.shortDesc.toLowerCase().includes(normalizedQuery)),
              );
              if (items.length === 0) return null;

              return (
                <div key={category}>
                  <p className="mb-1.5 px-1 text-[10px] font-semibold tracking-wider text-[#666E82] uppercase">
                    {category}
                  </p>
                  <div className="space-y-1">
                    {items.map((item) => {
                      const Icon = BRAINSTORM_ICON_MAP[item.kind];
                      const palette = COLOR_PALETTE[item.defaultColor];
                      return (
                        <button
                          key={item.kind}
                          type="button"
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData(
                              'application/devstudio-kind',
                              item.kind,
                            );
                            e.dataTransfer.effectAllowed = 'copy';
                          }}
                          onClick={() => onInsertNode(item.kind)}
                          title="Click to insert or drag onto canvas"
                          className="group flex w-full items-center gap-2.5 rounded-lg border border-[#222634] bg-[#131620] p-2 text-left transition-all hover:border-indigo-500/45 hover:bg-[#171B27] active:scale-[0.99]"
                        >
                          <span
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border"
                            style={{
                              backgroundColor: palette.badgeBg,
                              borderColor: palette.cardBorder,
                              color: palette.accentText,
                            }}
                          >
                            <Icon className="h-3.5 w-3.5" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium text-[#E5E8F0] group-hover:text-white">
                              {item.label}
                            </p>
                            <p className="truncate text-[10px] text-[#7D859A]">
                              {item.shortDesc}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          : archCategories.map((category) => {
              const items = ARCH_CATALOG.filter(
                (item) =>
                  item.category === category &&
                  (!normalizedQuery ||
                    item.label.toLowerCase().includes(normalizedQuery) ||
                    item.shortDesc.toLowerCase().includes(normalizedQuery) ||
                    item.defaultTechStack
                      .toLowerCase()
                      .includes(normalizedQuery)),
              );
              if (items.length === 0) return null;

              return (
                <div key={category}>
                  <p className="mb-1.5 px-1 text-[10px] font-semibold tracking-wider text-[#666E82] uppercase">
                    {category}
                  </p>
                  <div className="space-y-1">
                    {items.map((item) => {
                      const Icon = getArchComponentIcon(item.kind);
                      const palette = COLOR_PALETTE[item.defaultColor];
                      return (
                        <button
                          key={item.kind}
                          type="button"
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData(
                              'application/devstudio-kind',
                              item.kind,
                            );
                            e.dataTransfer.effectAllowed = 'copy';
                          }}
                          onClick={() => onInsertNode(item.kind)}
                          title="Click to insert or drag onto canvas"
                          className="group flex w-full items-center gap-2.5 rounded-lg border border-[#222634] bg-[#131620] p-2 text-left transition-all hover:border-indigo-500/45 hover:bg-[#171B27] active:scale-[0.99]"
                        >
                          <span
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border"
                            style={{
                              backgroundColor: palette.badgeBg,
                              borderColor: palette.cardBorder,
                              color: palette.accentText,
                            }}
                          >
                            <Icon className="h-3.5 w-3.5" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium text-[#E5E8F0] group-hover:text-white">
                              {item.label}
                            </p>
                            <p className="truncate text-[10px] text-[#7D859A]">
                              {item.defaultTechStack}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
      </div>

      {/* Starter Blueprints Switcher */}
      <div className="relative border-t border-[#1E222E] p-2.5">
        <button
          type="button"
          onClick={() => setPresetsOpen((prev) => !prev)}
          className="flex w-full items-center justify-between rounded-lg border border-[#282D3D] bg-[#141824] px-2.5 py-2 text-xs font-medium text-[#D5DAE6] transition-colors hover:border-indigo-500/40 hover:bg-[#191E2D]"
        >
          <span className="flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
            <span>Starter Blueprints</span>
          </span>
          <ChevronDown
            className={cn(
              'h-3.5 w-3.5 text-[#7D859A] transition-transform',
              presetsOpen && 'rotate-180',
            )}
          />
        </button>

        {presetsOpen && (
          <div className="absolute right-2.5 bottom-13 left-2.5 z-30 rounded-xl border border-[#2D3244] bg-[#151824] p-1.5 shadow-2xl shadow-black/70">
            <p className="px-2 py-1 text-[10px] font-semibold text-[#7D859A] uppercase">
              Load onto active canvas
            </p>
            {studio === 'brainstorming' ? (
              <>
                {(
                  [
                    { id: 'mindmap', label: 'Product Mind Map' },
                    { id: 'sprint', label: 'Sprint Planning & Specs' },
                    { id: 'userflow', label: 'Offline Sync User Flow' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onLoadPreset(p.id);
                      setPresetsOpen(false);
                    }}
                    className="flex w-full rounded-md px-2.5 py-1.5 text-left text-xs text-[#E2E6F0] hover:bg-[#212638]"
                  >
                    {p.label}
                  </button>
                ))}
              </>
            ) : (
              <>
                {(
                  [
                    { id: 'ecommerce', label: 'Microservices E-Commerce' },
                    { id: 'event-pipeline', label: 'Event-Driven Pipeline' },
                    { id: 'auth-stack', label: 'Auth + Gateway + Cache' },
                    { id: 'blank-arch', label: 'Minimal API + DB Stack' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onLoadPreset(p.id);
                      setPresetsOpen(false);
                    }}
                    className="flex w-full rounded-md px-2.5 py-1.5 text-left text-xs text-[#E2E6F0] hover:bg-[#212638]"
                  >
                    {p.label}
                  </button>
                ))}
              </>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
