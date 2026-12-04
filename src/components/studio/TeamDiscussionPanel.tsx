import { Clock, Send, WifiOff } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { ChatMessage } from '../../types/studio';
import { cn } from '../../utils/format';

interface TeamDiscussionPanelProps {
  messages: ChatMessage[];
  isOffline: boolean;
  onSendMessage: (content: string) => void;
}

export function TeamDiscussionPanel({
  messages,
  isOffline,
  onSendMessage,
}: TeamDiscussionPanelProps) {
  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages.length]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned) return;
    onSendMessage(cleaned);
    setDraft('');
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {isOffline && (
        <div className="flex items-center gap-2 border-b border-amber-500/20 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
          <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-300" />
          <span>
            Offline mode — messages queue locally and sync automatically on
            reconnect.
          </span>
        </div>
      )}

      <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto p-3">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className="rounded-lg border border-[#212533] bg-[#131620] p-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <span
                  style={{ backgroundColor: msg.senderColor }}
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[9px] font-semibold text-white"
                >
                  {msg.senderInitials}
                </span>
                <span className="truncate text-[11px] font-semibold text-[#E5E8F0]">
                  {msg.senderName}
                </span>
                <span className="rounded bg-[#1D2130] px-1.5 py-0.5 text-[9px] text-[#8E96AB]">
                  {msg.senderRole}
                </span>
              </div>
              <span className="shrink-0 font-mono text-[10px] text-[#6E768C]">
                {msg.timestamp}
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#CBD2E1]">
              {msg.content}
            </p>
            {msg.syncStatus === 'pending' && (
              <div className="mt-1.5 flex items-center gap-1 text-[10px] text-amber-300">
                <Clock className="h-3 w-3" />
                <span>Queued offline • Waiting to sync</span>
              </div>
            )}
          </div>
        ))}
      </div>

      <form
        onSubmit={handleSubmit}
        className="border-t border-[#1E222E] bg-[#0F1117] p-2.5"
      >
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={
              isOffline
                ? 'Queue message offline...'
                : 'Discuss design or slides...'
            }
            className="h-8 min-w-0 flex-1 rounded-lg border border-[#242836] bg-[#141720] px-2.5 text-xs text-[#F1F3F9] placeholder-[#646B7F] focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!draft.trim()}
            aria-label="Send message"
            className={cn(
              'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors',
              draft.trim()
                ? 'bg-indigo-600 text-white hover:bg-indigo-500'
                : 'bg-[#1A1D28] text-[#5B6275]',
            )}
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </div>
      </form>
    </div>
  );
}
