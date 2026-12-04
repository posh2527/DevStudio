import { Keyboard, RotateCcw, Server } from 'lucide-react';
import { useState } from 'react';
import { ENV_CONFIG } from '../../config/env';
import { Modal } from '../ui/Modal';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onResetMockData: () => Promise<void>;
}

export function SettingsModal({
  isOpen,
  onClose,
  onResetMockData,
}: SettingsModalProps) {
  const [isResetting, setIsResetting] = useState(false);

  const handleReset = async () => {
    setIsResetting(true);
    try {
      await onResetMockData();
      onClose();
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Workspace Settings"
      description="Environment readiness and local mock storage controls."
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4">
        <div className="rounded-lg border border-[#242836] bg-[#0F1118] p-3.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#E5E8F0]">
            <Server className="h-3.5 w-3.5 text-indigo-400" />
            <span>API Integration Configuration</span>
          </div>
          <div className="mt-2.5 space-y-1.5 text-[11px] text-[#9CA3B8]">
            <div className="flex items-center justify-between gap-2">
              <span>Service Mode</span>
              <span className="rounded border border-indigo-500/25 bg-indigo-500/10 px-1.5 py-0.5 font-mono text-[10px] text-indigo-300">
                {ENV_CONFIG.USE_MOCK_API ? 'Mock Service' : 'HTTP API'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span>Configured Base URL</span>
              <code className="truncate rounded bg-[#181B25] px-1.5 py-0.5 text-[10px] text-[#CBD2E1]">
                {ENV_CONFIG.API_BASE_URL}
              </code>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-[#242836] bg-[#0F1118] p-3.5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#E5E8F0]">
                Reset Local Mock Projects
              </p>
              <p className="mt-0.5 text-[11px] text-[#8A91A6]">
                Restore the default sample engineering projects in browser storage.
              </p>
            </div>
            <button
              type="button"
              onClick={handleReset}
              disabled={isResetting}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[#2E3344] bg-[#171A24] px-3 text-xs font-medium text-[#E2E6F0] hover:bg-[#1E2230] disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{isResetting ? 'Resetting...' : 'Reset'}</span>
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function HelpModal({ isOpen, onClose }: HelpModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Help & Shortcuts"
      description="Quick reference for navigating the DevStudio dashboard."
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4">
        <div className="rounded-lg border border-[#242836] bg-[#0F1118] p-3.5">
          <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold text-[#E5E8F0]">
            <Keyboard className="h-3.5 w-3.5 text-indigo-400" />
            <span>Keyboard Shortcuts</span>
          </div>
          <div className="space-y-2 text-xs text-[#9CA3B8]">
            <div className="flex items-center justify-between">
              <span>Focus project search</span>
              <kbd className="rounded border border-[#2D3242] bg-[#171A24] px-2 py-0.5 font-mono text-[10px] text-[#E2E6F0]">
                ⌘K / Ctrl+K
              </kbd>
            </div>
            <div className="flex items-center justify-between">
              <span>Close active modal or menu</span>
              <kbd className="rounded border border-[#2D3242] bg-[#171A24] px-2 py-0.5 font-mono text-[10px] text-[#E2E6F0]">
                Esc
              </kbd>
            </div>
          </div>
        </div>

        <p className="text-[11px] leading-relaxed text-[#8A91A6]">
          This preview covers the DevStudio project dashboard. Canvas editing,
          CRDT sync, and remote collaboration endpoints are reserved for
          subsequent integration phases.
        </p>
      </div>
    </Modal>
  );
}
