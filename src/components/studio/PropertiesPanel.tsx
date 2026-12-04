import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDownToLine,
  ArrowUpToLine,
  Copy,
  Lock,
  Sliders,
  Trash2,
  Unlock,
} from 'lucide-react';
import type { DesignElement, SlideElement } from '../../types/studio';
import { cn } from '../../utils/format';

type AnyCanvasElement = DesignElement | SlideElement;

const COLOR_SWATCHES = [
  'transparent',
  '#0E1118',
  '#171B27',
  '#1E2436',
  '#6366F1',
  '#0EA5E9',
  '#10B981',
  '#F59E0B',
  '#EC4899',
  '#F1F3F9',
];

interface PropertiesPanelProps {
  selectedElement: AnyCanvasElement | null;
  selectedCount: number;
  onUpdate: (patch: Partial<AnyCanvasElement>) => void;
  onBringForward: () => void;
  onSendBackward: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

export function PropertiesPanel({
  selectedElement,
  selectedCount,
  onUpdate,
  onBringForward,
  onSendBackward,
  onDuplicate,
  onDelete,
}: PropertiesPanelProps) {
  if (!selectedElement) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-5 text-center">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#242938] bg-[#141824] text-[#7D859B]">
          <Sliders className="h-4 w-4" />
        </div>
        <p className="mt-3 text-xs font-semibold text-[#E2E6F0]">
          No selection
        </p>
        <p className="mt-1 text-[11px] leading-relaxed text-[#7E869C]">
          Click any component, frame, or slide element to customize layout,
          colors, typography, and layering.
        </p>
      </div>
    );
  }

  const isDesignToggle =
    'checked' in selectedElement && selectedElement.kind === 'toggle';

  return (
    <div className="flex-1 space-y-4 overflow-y-auto p-3.5 text-xs">
      {/* Header + Actions */}
      <div className="flex items-center justify-between border-b border-[#1E222E] pb-2.5">
        <div className="min-w-0">
          <p className="truncate font-semibold text-[#F1F3F9]">
            {'name' in selectedElement
              ? selectedElement.name
              : selectedElement.kind.toUpperCase()}
          </p>
          <p className="text-[10px] text-[#7A8299]">
            {selectedCount > 1
              ? `${selectedCount} objects selected`
              : `Layer z-${selectedElement.zIndex}`}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onUpdate({ locked: !selectedElement.locked })}
            title={selectedElement.locked ? 'Unlock' : 'Lock'}
            className={cn(
              'rounded p-1.5 transition-colors',
              selectedElement.locked
                ? 'bg-amber-500/15 text-amber-300'
                : 'text-[#848C9F] hover:bg-[#1C202E] hover:text-white',
            )}
          >
            {selectedElement.locked ? (
              <Lock className="h-3.5 w-3.5" />
            ) : (
              <Unlock className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={onDuplicate}
            title="Duplicate (Ctrl+D)"
            className="rounded p-1.5 text-[#848C9F] hover:bg-[#1C202E] hover:text-white"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            title="Delete (Del)"
            className="rounded p-1.5 text-[#848C9F] hover:bg-rose-500/15 hover:text-rose-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Position & Size */}
      <div>
        <p className="mb-1.5 text-[10px] font-semibold tracking-wider text-[#6E768C] uppercase">
          Layout
        </p>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              { key: 'x', label: 'X', val: selectedElement.x },
              { key: 'y', label: 'Y', val: selectedElement.y },
              { key: 'width', label: 'W', val: selectedElement.width },
              { key: 'height', label: 'H', val: selectedElement.height },
            ] as const
          ).map((field) => (
            <label
              key={field.key}
              className="flex items-center gap-2 rounded-md border border-[#242836] bg-[#131620] px-2 py-1"
            >
              <span className="font-mono text-[10px] text-[#70788E]">
                {field.label}
              </span>
              <input
                type="number"
                value={Math.round(field.val)}
                onChange={(e) => {
                  const num = Number(e.target.value);
                  if (!Number.isNaN(num)) {
                    onUpdate({
                      [field.key]:
                        field.key === 'width' || field.key === 'height'
                          ? Math.max(16, num)
                          : num,
                    });
                  }
                }}
                className="w-full bg-transparent font-mono text-[11px] text-[#E5E8F0] focus:outline-none"
              />
            </label>
          ))}
        </div>
      </div>

      {/* Text & Subtext */}
      <div className="space-y-2">
        <p className="text-[10px] font-semibold tracking-wider text-[#6E768C] uppercase">
          Content
        </p>
        <div>
          <label className="mb-1 block text-[11px] text-[#949DB3]">
            Primary Text
          </label>
          <textarea
            rows={2}
            value={selectedElement.text}
            onChange={(e) => onUpdate({ text: e.target.value })}
            className="w-full resize-none rounded-md border border-[#242836] bg-[#131620] px-2.5 py-1.5 text-xs text-[#F1F3F9] focus:border-indigo-500 focus:outline-none"
          />
        </div>
        {selectedElement.subtext !== undefined && (
          <div>
            <label className="mb-1 block text-[11px] text-[#949DB3]">
              Secondary / Items
            </label>
            <textarea
              rows={3}
              value={selectedElement.subtext}
              onChange={(e) => onUpdate({ subtext: e.target.value })}
              className="w-full resize-none rounded-md border border-[#242836] bg-[#131620] px-2.5 py-1.5 text-xs text-[#CBD2E1] focus:border-indigo-500 focus:outline-none"
            />
          </div>
        )}
        {isDesignToggle && (
          <label className="flex cursor-pointer items-center justify-between rounded-md border border-[#242836] bg-[#131620] px-2.5 py-1.5">
            <span className="text-[11px] text-[#CBD2E1]">Toggle Active</span>
            <input
              type="checkbox"
              checked={Boolean((selectedElement as DesignElement).checked)}
              onChange={(e) => onUpdate({ checked: e.target.checked })}
              className="accent-indigo-500"
            />
          </label>
        )}
      </div>

      {/* Typography */}
      <div className="space-y-2">
        <p className="text-[10px] font-semibold tracking-wider text-[#6E768C] uppercase">
          Typography
        </p>
        <div className="grid grid-cols-2 gap-2">
          <label className="flex items-center justify-between rounded-md border border-[#242836] bg-[#131620] px-2 py-1">
            <span className="text-[10px] text-[#7D859B]">Size</span>
            <input
              type="number"
              min={9}
              max={72}
              value={selectedElement.fontSize}
              onChange={(e) =>
                onUpdate({ fontSize: Math.max(9, Number(e.target.value) || 12) })
              }
              className="w-12 bg-transparent text-right font-mono text-[11px] text-[#E5E8F0] focus:outline-none"
            />
          </label>
          <select
            value={selectedElement.fontWeight}
            onChange={(e) =>
              onUpdate({
                fontWeight: e.target.value as AnyCanvasElement['fontWeight'],
              })
            }
            className="rounded-md border border-[#242836] bg-[#131620] px-2 py-1 text-[11px] text-[#E5E8F0] focus:outline-none"
          >
            <option value="normal">Regular</option>
            <option value="medium">Medium</option>
            <option value="semibold">Semibold</option>
            <option value="bold">Bold</option>
          </select>
        </div>

        <div className="grid grid-cols-3 gap-1 rounded-md border border-[#242836] bg-[#131620] p-0.5">
          {(
            [
              { id: 'left', icon: AlignLeft },
              { id: 'center', icon: AlignCenter },
              { id: 'right', icon: AlignRight },
            ] as const
          ).map(({ id, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => onUpdate({ textAlign: id })}
              className={cn(
                'flex items-center justify-center rounded py-1 transition-colors',
                selectedElement.textAlign === id
                  ? 'bg-indigo-500/20 text-indigo-300'
                  : 'text-[#848C9F] hover:text-white',
              )}
            >
              <Icon className="h-3.5 w-3.5" />
            </button>
          ))}
        </div>
      </div>

      {/* Colors */}
      <div className="space-y-2.5">
        <p className="text-[10px] font-semibold tracking-wider text-[#6E768C] uppercase">
          Appearance
        </p>

        {(
          [
            { key: 'fillColor', label: 'Fill', val: selectedElement.fillColor },
            {
              key: 'strokeColor',
              label: 'Border',
              val: selectedElement.strokeColor,
            },
            { key: 'textColor', label: 'Text', val: selectedElement.textColor },
          ] as const
        ).map((c) => (
          <div key={c.key} className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-[#949DB3]">{c.label}</span>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={
                    c.val.startsWith('#') && c.val.length === 7
                      ? c.val
                      : '#6366F1'
                  }
                  onChange={(e) => onUpdate({ [c.key]: e.target.value })}
                  className="h-4 w-5 cursor-pointer rounded border border-white/15 bg-transparent"
                />
                <span className="font-mono text-[10px] text-[#7D859B]">
                  {c.val === 'transparent' ? 'None' : c.val}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap gap-1">
              {COLOR_SWATCHES.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => onUpdate({ [c.key]: swatch })}
                  title={swatch}
                  className={cn(
                    'h-4 w-4 rounded-sm border transition-transform hover:scale-110',
                    c.val === swatch
                      ? 'border-white ring-1 ring-indigo-400'
                      : 'border-white/15',
                  )}
                  style={{
                    backgroundColor:
                      swatch === 'transparent' ? '#0B0C10' : swatch,
                    backgroundImage:
                      swatch === 'transparent'
                        ? 'linear-gradient(45deg, #ef4444 1px, transparent 1px)'
                        : undefined,
                  }}
                />
              ))}
            </div>
          </div>
        ))}

        {/* Radius & Opacity */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <label className="space-y-1">
            <span className="flex justify-between text-[10px] text-[#8A92A8]">
              <span>Radius</span>
              <span className="font-mono">{selectedElement.borderRadius}px</span>
            </span>
            <input
              type="range"
              min={0}
              max={32}
              value={Math.min(32, selectedElement.borderRadius)}
              onChange={(e) =>
                onUpdate({ borderRadius: Number(e.target.value) })
              }
              className="w-full accent-indigo-500"
            />
          </label>
          <label className="space-y-1">
            <span className="flex justify-between text-[10px] text-[#8A92A8]">
              <span>Opacity</span>
              <span className="font-mono">{selectedElement.opacity}%</span>
            </span>
            <input
              type="range"
              min={15}
              max={100}
              value={selectedElement.opacity}
              onChange={(e) => onUpdate({ opacity: Number(e.target.value) })}
              className="w-full accent-indigo-500"
            />
          </label>
        </div>
      </div>

      {/* Layer ordering */}
      <div className="border-t border-[#1E222E] pt-3">
        <p className="mb-1.5 text-[10px] font-semibold tracking-wider text-[#6E768C] uppercase">
          Layer Order
        </p>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onBringForward}
            className="inline-flex h-7 items-center justify-center gap-1 rounded-md border border-[#242836] bg-[#141720] text-[11px] text-[#CBD2E1] hover:bg-[#1C202E]"
          >
            <ArrowUpToLine className="h-3 w-3" />
            <span>Forward</span>
          </button>
          <button
            type="button"
            onClick={onSendBackward}
            className="inline-flex h-7 items-center justify-center gap-1 rounded-md border border-[#242836] bg-[#141720] text-[11px] text-[#CBD2E1] hover:bg-[#1C202E]"
          >
            <ArrowDownToLine className="h-3 w-3" />
            <span>Backward</span>
          </button>
        </div>
      </div>
    </div>
  );
}
