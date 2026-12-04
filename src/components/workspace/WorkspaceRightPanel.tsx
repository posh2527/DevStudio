import {
  ArrowDownToLine,
  ArrowUpToLine,
  Clock,
  Copy,
  Link2,
  Lock,
  MessageSquare,
  Send,
  SlidersHorizontal,
  Trash2,
  Unlock,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { COLOR_PALETTE, isArchKind } from '../../data/studioPresets';
import type {
  CanvasConnector,
  CanvasNode,
  ChatMessage,
  ColorToken,
  ConnectorDirection,
  ConnectorLineStyle,
  ConnectorRouting,
  RequirementPriority,
  RequirementStatus,
  StudioMode,
} from '../../types/canvas';
import { cn } from '../../utils/format';

interface WorkspaceRightPanelProps {
  studio: StudioMode;
  selectedNodes: CanvasNode[];
  selectedConnector: CanvasConnector | null;
  messages: ChatMessage[];
  isOnline: boolean;
  onUpdateNode: (
    nodeId: string,
    patch: Partial<CanvasNode>,
    description?: string,
  ) => void;
  onUpdateConnector: (
    connectorId: string,
    patch: Partial<CanvasConnector>,
  ) => void;
  onDeleteSelection: () => void;
  onDuplicateSelection: () => void;
  onChangeLayerOrder: (nodeId: string, dir: 'front' | 'back') => void;
  onAddMindMapBranch: (parentId: string) => void;
  onSendMessage: (text: string, linkedNodeId?: string) => void;
  onFocusNode: (nodeId: string) => void;
}

const COLOR_TOKENS: ColorToken[] = [
  'indigo',
  'sky',
  'emerald',
  'amber',
  'rose',
  'violet',
  'slate',
];

export function WorkspaceRightPanel({
  studio,
  selectedNodes,
  selectedConnector,
  messages,
  isOnline,
  onUpdateNode,
  onUpdateConnector,
  onDeleteSelection,
  onDuplicateSelection,
  onChangeLayerOrder,
  onAddMindMapBranch,
  onSendMessage,
  onFocusNode,
}: WorkspaceRightPanelProps) {
  const [activeTab, setActiveTab] = useState<'properties' | 'chat'>(
    'properties',
  );
  const [chatInput, setChatInput] = useState('');
  const [attachSelectedNode, setAttachSelectedNode] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const singleNode = selectedNodes.length === 1 ? selectedNodes[0] : null;
  const queuedCount = messages.filter((m) => m.syncStatus === 'queued').length;

  useEffect(() => {
    if (activeTab === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeTab, messages.length]);

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    onSendMessage(
      chatInput,
      attachSelectedNode && singleNode ? singleNode.id : undefined,
    );
    setChatInput('');
    setAttachSelectedNode(false);
  };

  return (
    <aside className="z-20 flex w-76 shrink-0 flex-col border-l border-[#212533] bg-[#0F1117]">
      {/* Tab Header */}
      <div className="grid grid-cols-2 border-b border-[#1E222E] p-1.5">
        <button
          type="button"
          onClick={() => setActiveTab('properties')}
          className={cn(
            'flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-colors',
            activeTab === 'properties'
              ? 'bg-[#191D2B] text-[#F1F3F9]'
              : 'text-[#848CA2] hover:text-[#CBD2E1]',
          )}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span>Properties</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('chat')}
          className={cn(
            'flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-colors',
            activeTab === 'chat'
              ? 'bg-[#191D2B] text-[#F1F3F9]'
              : 'text-[#848CA2] hover:text-[#CBD2E1]',
          )}
        >
          <MessageSquare className="h-3.5 w-3.5" />
          <span>Team Chat</span>
          <span className="rounded-full bg-[#222738] px-1.5 py-0.2 text-[10px] text-[#AEB6C8]">
            {messages.length}
          </span>
        </button>
      </div>

      {/* PROPERTIES INSPECTOR TAB */}
      {activeTab === 'properties' && (
        <div className="flex-1 space-y-4 overflow-y-auto p-3.5">
          {!singleNode && selectedNodes.length === 0 && !selectedConnector && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#222634] bg-[#131620] p-3.5">
                <p className="text-xs font-semibold text-[#E5E8F0]">
                  {studio === 'architecture'
                    ? 'System Architecture Studio'
                    : 'Brainstorming Studio'}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-[#8E96AB]">
                  {studio === 'architecture'
                    ? 'Select any service, database, or connector to edit its tech stack, endpoint, replicas, and protocol routing.'
                    : 'Select any sticky note, mind map node, requirement card, or flowchart block to customize colors, priority, and status.'}
                </p>
              </div>

              <div className="rounded-xl border border-[#222634] bg-[#12151E] p-3.5 text-[11px] text-[#8E96AB]">
                <p className="font-semibold text-[#CBD2E1]">Quick Controls</p>
                <ul className="mt-2 space-y-1.5">
                  <li>• Drag components from left palette onto canvas</li>
                  <li>• Drag any node’s edge port to draw connectors</li>
                  <li>• Double-click any node or edge to edit inline</li>
                  <li>• Ctrl+Z undoes only your personal actions</li>
                  {studio === 'brainstorming' && (
                    <li>• Press Tab on a mind map node to branch</li>
                  )}
                </ul>
              </div>
            </div>
          )}

          {/* Multi-selection */}
          {selectedNodes.length > 1 && (
            <div className="space-y-4">
              <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3">
                <p className="text-xs font-semibold text-indigo-200">
                  {selectedNodes.length} objects selected
                </p>
                <p className="mt-0.5 text-[11px] text-[#9CA3B8]">
                  Apply bulk color or manage selection.
                </p>
              </div>

              <div>
                <p className="mb-1.5 text-[11px] font-medium text-[#9CA3B8]">
                  Bulk Color
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {COLOR_TOKENS.map((token) => (
                    <button
                      key={token}
                      type="button"
                      onClick={() => {
                        for (const n of selectedNodes) {
                          onUpdateNode(n.id, { color: token }, 'Bulk recolor');
                        }
                      }}
                      title={COLOR_PALETTE[token].label}
                      className="h-6 w-6 rounded-full border border-white/20 transition-transform hover:scale-110"
                      style={{ backgroundColor: COLOR_PALETTE[token].hex }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onDuplicateSelection}
                  className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#282D3D] bg-[#151822] text-xs font-medium text-[#E2E6F0] hover:bg-[#1B1F2D]"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Duplicate</span>
                </button>
                <button
                  type="button"
                  onClick={onDeleteSelection}
                  className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          )}

          {/* Single Node Inspector */}
          {singleNode && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded border border-[#2B3042] bg-[#161923] px-2 py-0.5 font-mono text-[10px] text-[#AEB6C8] uppercase">
                  {singleNode.kind}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateNode(
                        singleNode.id,
                        { locked: !singleNode.locked },
                        singleNode.locked ? 'Unlock node' : 'Lock node',
                      )
                    }
                    title={singleNode.locked ? 'Unlock' : 'Lock position'}
                    className="flex h-7 w-7 items-center justify-center rounded-md border border-[#262A38] bg-[#141720] text-[#9CA3B8] hover:text-white"
                  >
                    {singleNode.locked ? (
                      <Lock className="h-3.5 w-3.5 text-amber-400" />
                    ) : (
                      <Unlock className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={onDuplicateSelection}
                    title="Duplicate (Ctrl+D)"
                    className="flex h-7 w-7 items-center justify-center rounded-md border border-[#262A38] bg-[#141720] text-[#9CA3B8] hover:text-white"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onDeleteSelection}
                    title="Delete (Del)"
                    className="flex h-7 w-7 items-center justify-center rounded-md border border-rose-500/25 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Title */}
              <div>
                <label className="block text-[11px] font-medium text-[#9CA3B8]">
                  Title / Label
                </label>
                <input
                  type="text"
                  value={singleNode.title}
                  onChange={(e) =>
                    onUpdateNode(
                      singleNode.id,
                      { title: e.target.value },
                      'Rename node',
                    )
                  }
                  className="mt-1 h-8 w-full rounded-lg border border-[#262A38] bg-[#131620] px-2.5 text-xs text-[#F1F3F9] focus:border-indigo-500 focus:outline-none"
                />
              </div>

              {/* Body */}
              <div>
                <label className="block text-[11px] font-medium text-[#9CA3B8]">
                  Description / Notes
                </label>
                <textarea
                  rows={3}
                  value={singleNode.body}
                  onChange={(e) =>
                    onUpdateNode(
                      singleNode.id,
                      { body: e.target.value },
                      'Update notes',
                    )
                  }
                  className="mt-1 w-full resize-none rounded-lg border border-[#262A38] bg-[#131620] px-2.5 py-1.5 text-xs text-[#E5E8F0] focus:border-indigo-500 focus:outline-none"
                />
              </div>

              {/* Color Picker */}
              <div>
                <span className="block text-[11px] font-medium text-[#9CA3B8]">
                  Color Accent
                </span>
                <div className="mt-1.5 flex items-center gap-1.5">
                  {COLOR_TOKENS.map((token) => (
                    <button
                      key={token}
                      type="button"
                      onClick={() =>
                        onUpdateNode(
                          singleNode.id,
                          { color: token },
                          'Change color',
                        )
                      }
                      title={COLOR_PALETTE[token].label}
                      className={cn(
                        'h-6 w-6 rounded-full border transition-transform hover:scale-110',
                        singleNode.color === token
                          ? 'scale-110 border-white ring-2 ring-indigo-400/60'
                          : 'border-white/20',
                      )}
                      style={{ backgroundColor: COLOR_PALETTE[token].hex }}
                    />
                  ))}
                </div>
              </div>

              {/* Brainstorming Specific Metadata */}
              {singleNode.kind === 'requirement' && (
                <div className="grid grid-cols-2 gap-2 border-t border-[#1E222E] pt-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[#9CA3B8]">
                      Priority
                    </label>
                    <select
                      value={singleNode.priority ?? 'P1'}
                      onChange={(e) =>
                        onUpdateNode(
                          singleNode.id,
                          { priority: e.target.value as RequirementPriority },
                          'Update priority',
                        )
                      }
                      className="mt-1 h-8 w-full rounded-lg border border-[#262A38] bg-[#131620] px-2 text-xs text-[#F1F3F9] focus:border-indigo-500 focus:outline-none"
                    >
                      <option value="P0">P0 • Critical</option>
                      <option value="P1">P1 • High</option>
                      <option value="P2">P2 • Normal</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#9CA3B8]">
                      Status
                    </label>
                    <select
                      value={singleNode.status ?? 'planned'}
                      onChange={(e) =>
                        onUpdateNode(
                          singleNode.id,
                          { status: e.target.value as RequirementStatus },
                          'Update status',
                        )
                      }
                      className="mt-1 h-8 w-full rounded-lg border border-[#262A38] bg-[#131620] px-2 text-xs text-[#F1F3F9] focus:border-indigo-500 focus:outline-none"
                    >
                      <option value="idea">Idea</option>
                      <option value="planned">Planned</option>
                      <option value="in-progress">In Progress</option>
                      <option value="done">Done</option>
                    </select>
                  </div>
                </div>
              )}

              {singleNode.kind === 'sticky' && (
                <div>
                  <label className="block text-[11px] font-medium text-[#9CA3B8]">
                    Sticky Tag
                  </label>
                  <input
                    type="text"
                    value={singleNode.tag ?? ''}
                    placeholder="e.g. Idea, Risk, UX"
                    onChange={(e) =>
                      onUpdateNode(
                        singleNode.id,
                        { tag: e.target.value },
                        'Update tag',
                      )
                    }
                    className="mt-1 h-8 w-full rounded-lg border border-[#262A38] bg-[#131620] px-2.5 text-xs text-[#F1F3F9] focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              )}

              {(singleNode.kind === 'mindmap-root' ||
                singleNode.kind === 'mindmap-node') && (
                <button
                  type="button"
                  onClick={() => onAddMindMapBranch(singleNode.id)}
                  className="flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/15 text-xs font-medium text-indigo-200 hover:bg-indigo-500/25"
                >
                  <span>+ Add Child Branch</span>
                </button>
              )}

              {/* Architecture Specific Metadata */}
              {isArchKind(singleNode.kind) && (
                <div className="space-y-2.5 border-t border-[#1E222E] pt-3">
                  <p className="text-[10px] font-semibold tracking-wider text-[#666E82] uppercase">
                    Engineering Specs
                  </p>
                  <div>
                    <label className="block text-[11px] font-medium text-[#9CA3B8]">
                      Tech Stack / Runtime
                    </label>
                    <input
                      type="text"
                      value={singleNode.techStack ?? ''}
                      placeholder="e.g. Go 1.23, PostgreSQL 16"
                      onChange={(e) =>
                        onUpdateNode(
                          singleNode.id,
                          { techStack: e.target.value },
                          'Update tech stack',
                        )
                      }
                      className="mt-1 h-8 w-full rounded-lg border border-[#262A38] bg-[#131620] px-2.5 text-xs text-[#F1F3F9] focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-medium text-[#9CA3B8]">
                        Endpoint / Port
                      </label>
                      <input
                        type="text"
                        value={singleNode.endpoint ?? ''}
                        placeholder=":8080"
                        onChange={(e) =>
                          onUpdateNode(
                            singleNode.id,
                            { endpoint: e.target.value },
                            'Update endpoint',
                          )
                        }
                        className="mt-1 h-8 w-full rounded-lg border border-[#262A38] bg-[#131620] px-2 font-mono text-[11px] text-[#F1F3F9] focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#9CA3B8]">
                        Replicas / Scale
                      </label>
                      <input
                        type="text"
                        value={singleNode.replicas ?? ''}
                        placeholder="e.g. 3 pods"
                        onChange={(e) =>
                          onUpdateNode(
                            singleNode.id,
                            { replicas: e.target.value },
                            'Update replicas',
                          )
                        }
                        className="mt-1 h-8 w-full rounded-lg border border-[#262A38] bg-[#131620] px-2 font-mono text-[11px] text-[#F1F3F9] focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Geometry & Layering */}
              <div className="space-y-2 border-t border-[#1E222E] pt-3">
                <p className="text-[10px] font-semibold tracking-wider text-[#666E82] uppercase">
                  Layout & Layer
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { key: 'x', label: 'X' },
                      { key: 'y', label: 'Y' },
                      { key: 'width', label: 'W' },
                      { key: 'height', label: 'H' },
                    ] as const
                  ).map((field) => (
                    <label
                      key={field.key}
                      className="flex items-center justify-between rounded-md border border-[#242836] bg-[#131620] px-2 py-1 text-[11px] text-[#7D859A]"
                    >
                      <span>{field.label}</span>
                      <input
                        type="number"
                        value={Math.round(singleNode[field.key])}
                        onChange={(e) => {
                          const num = Number(e.target.value);
                          if (!Number.isNaN(num)) {
                            onUpdateNode(
                              singleNode.id,
                              {
                                [field.key]:
                                  field.key === 'width'
                                    ? Math.max(100, num)
                                    : field.key === 'height'
                                      ? Math.max(48, num)
                                      : num,
                              },
                              'Adjust geometry',
                            );
                          }
                        }}
                        className="w-14 bg-transparent text-right font-mono text-[11px] text-[#E5E8F0] focus:outline-none"
                      />
                    </label>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onChangeLayerOrder(singleNode.id, 'front')}
                    className="inline-flex h-7 items-center justify-center gap-1 rounded-md border border-[#262A38] bg-[#141720] text-[11px] text-[#CBD2E1] hover:bg-[#1B1F2C]"
                  >
                    <ArrowUpToLine className="h-3 w-3" />
                    <span>Bring Front</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeLayerOrder(singleNode.id, 'back')}
                    className="inline-flex h-7 items-center justify-center gap-1 rounded-md border border-[#262A38] bg-[#141720] text-[11px] text-[#CBD2E1] hover:bg-[#1B1F2C]"
                  >
                    <ArrowDownToLine className="h-3 w-3" />
                    <span>Send Back</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Selected Connector Inspector */}
          {selectedConnector && !singleNode && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="rounded border border-indigo-500/30 bg-indigo-500/12 px-2 py-0.5 font-mono text-[10px] text-indigo-300 uppercase">
                  Connector
                </span>
                <button
                  type="button"
                  onClick={onDeleteSelection}
                  className="flex h-7 w-7 items-center justify-center rounded-md border border-rose-500/25 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#9CA3B8]">
                  Relationship / Protocol Label
                </label>
                <input
                  type="text"
                  value={selectedConnector.label}
                  placeholder="e.g. HTTPS / REST, gRPC, Async"
                  onChange={(e) =>
                    onUpdateConnector(selectedConnector.id, {
                      label: e.target.value,
                    })
                  }
                  className="mt-1 h-8 w-full rounded-lg border border-[#262A38] bg-[#131620] px-2.5 text-xs text-[#F1F3F9] focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#9CA3B8]">
                  Routing Style
                </label>
                <div className="mt-1 grid grid-cols-3 gap-1">
                  {(['curved', 'orthogonal', 'straight'] as ConnectorRouting[]).map(
                    (routing) => (
                      <button
                        key={routing}
                        type="button"
                        onClick={() =>
                          onUpdateConnector(selectedConnector.id, { routing })
                        }
                        className={cn(
                          'rounded-md border py-1.5 text-[11px] font-medium capitalize',
                          selectedConnector.routing === routing
                            ? 'border-indigo-500/60 bg-indigo-500/20 text-indigo-200'
                            : 'border-[#252938] bg-[#141720] text-[#8F96AB] hover:text-white',
                        )}
                      >
                        {routing}
                      </button>
                    ),
                  )}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#9CA3B8]">
                  Line Style
                </label>
                <div className="mt-1 grid grid-cols-3 gap-1">
                  {(['solid', 'dashed', 'dotted'] as ConnectorLineStyle[]).map(
                    (lineStyle) => (
                      <button
                        key={lineStyle}
                        type="button"
                        onClick={() =>
                          onUpdateConnector(selectedConnector.id, { lineStyle })
                        }
                        className={cn(
                          'rounded-md border py-1.5 text-[11px] font-medium capitalize',
                          selectedConnector.lineStyle === lineStyle
                            ? 'border-indigo-500/60 bg-indigo-500/20 text-indigo-200'
                            : 'border-[#252938] bg-[#141720] text-[#8F96AB] hover:text-white',
                        )}
                      >
                        {lineStyle}
                      </button>
                    ),
                  )}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#9CA3B8]">
                  Arrow Direction
                </label>
                <div className="mt-1 grid grid-cols-3 gap-1">
                  {(
                    [
                      { id: 'forward', label: 'One-way' },
                      { id: 'both', label: 'Two-way' },
                      { id: 'none', label: 'Plain' },
                    ] as Array<{ id: ConnectorDirection; label: string }>
                  ).map((dir) => (
                    <button
                      key={dir.id}
                      type="button"
                      onClick={() =>
                        onUpdateConnector(selectedConnector.id, {
                          direction: dir.id,
                        })
                      }
                      className={cn(
                        'rounded-md border py-1.5 text-[11px] font-medium',
                        selectedConnector.direction === dir.id
                          ? 'border-indigo-500/60 bg-indigo-500/20 text-indigo-200'
                          : 'border-[#252938] bg-[#141720] text-[#8F96AB] hover:text-white',
                      )}
                    >
                      {dir.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-[11px] font-medium text-[#9CA3B8]">
                  Connector Color
                </span>
                <div className="mt-1.5 flex items-center gap-1.5">
                  {COLOR_TOKENS.map((token) => (
                    <button
                      key={token}
                      type="button"
                      onClick={() =>
                        onUpdateConnector(selectedConnector.id, {
                          color: token,
                        })
                      }
                      className={cn(
                        'h-6 w-6 rounded-full border transition-transform hover:scale-110',
                        selectedConnector.color === token
                          ? 'scale-110 border-white ring-2 ring-indigo-400/60'
                          : 'border-white/20',
                      )}
                      style={{ backgroundColor: COLOR_PALETTE[token].hex }}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TEAM DISCUSSION PANEL TAB */}
      {activeTab === 'chat' && (
        <div className="flex min-h-0 flex-1 flex-col">
          {/* Status Strip */}
          <div className="flex items-center justify-between border-b border-[#1E222E] bg-[#12151E] px-3 py-2 text-[11px]">
            <span className="text-[#9CA3B8]">
              Project Discussion ({studio})
            </span>
            {queuedCount > 0 ? (
              <span className="inline-flex items-center gap-1 text-amber-300">
                <Clock className="h-3 w-3" />
                {queuedCount} queued offline
              </span>
            ) : (
              <span className="text-emerald-400">
                {isOnline ? 'Synced' : 'Offline Ready'}
              </span>
            )}
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-3 overflow-y-auto p-3">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  'rounded-xl border p-2.5',
                  msg.syncStatus === 'queued'
                    ? 'border-amber-500/30 bg-amber-500/[0.06]'
                    : 'border-[#222634] bg-[#131620]',
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[9px] font-semibold text-white"
                      style={{ backgroundColor: msg.senderColor }}
                    >
                      {msg.senderInitials}
                    </span>
                    <span className="text-xs font-semibold text-[#E5E8F0]">
                      {msg.senderName}
                    </span>
                  </div>
                  <span className="text-[10px] text-[#757C90]">
                    {msg.timestamp}
                  </span>
                </div>

                <p className="mt-1.5 text-xs leading-relaxed text-[#CBD2E1]">
                  {msg.text}
                </p>

                <div className="mt-1.5 flex items-center justify-between gap-2">
                  {msg.linkedNodeId && msg.linkedNodeTitle ? (
                    <button
                      type="button"
                      onClick={() => onFocusNode(msg.linkedNodeId!)}
                      className="inline-flex items-center gap-1 rounded border border-indigo-500/35 bg-indigo-500/10 px-1.5 py-0.5 text-[10px] font-medium text-indigo-300 hover:bg-indigo-500/20"
                    >
                      <Link2 className="h-2.5 w-2.5" />
                      <span className="max-w-[140px] truncate">
                        {msg.linkedNodeTitle}
                      </span>
                    </button>
                  ) : (
                    <span />
                  )}

                  {msg.syncStatus === 'queued' && (
                    <span className="text-[10px] font-medium text-amber-300">
                      Queued offline
                    </span>
                  )}
                </div>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>

          {/* Chat Composer */}
          <form
            onSubmit={handleChatSubmit}
            className="border-t border-[#1E222E] bg-[#11131B] p-2.5"
          >
            {singleNode && (
              <label className="mb-2 flex cursor-pointer items-center gap-1.5 rounded-md border border-[#242836] bg-[#151824] px-2 py-1 text-[10px] text-[#9CA3B8]">
                <input
                  type="checkbox"
                  checked={attachSelectedNode}
                  onChange={(e) => setAttachSelectedNode(e.target.checked)}
                  className="rounded border-[#343A4E] accent-indigo-500"
                />
                <span className="truncate">
                  Tag selected:{' '}
                  <strong className="text-indigo-300">
                    {singleNode.title}
                  </strong>
                </span>
              </label>
            )}
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={
                  isOnline
                    ? 'Message team...'
                    : 'Offline — message will queue...'
                }
                className="h-8 flex-1 rounded-lg border border-[#272B3A] bg-[#0C0E14] px-2.5 text-xs text-[#F1F3F9] placeholder-[#656C80] focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!chatInput.trim()}
                aria-label="Send message"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white transition-colors hover:bg-indigo-500 disabled:opacity-40"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>
        </div>
      )}
    </aside>
  );
}
