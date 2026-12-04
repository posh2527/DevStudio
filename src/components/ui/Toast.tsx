import { CheckCircle2, Info, AlertCircle, X } from 'lucide-react';
import { cn } from '../../utils/format';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant?: 'success' | 'info' | 'error';
}

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed right-5 bottom-5 z-50 flex w-full max-w-sm flex-col gap-2"
      aria-live="polite"
      aria-label="Notifications"
    >
      {toasts.map((toast) => {
        const variant = toast.variant ?? 'info';
        return (
          <div
            key={toast.id}
            role="status"
            className={cn(
              'flex items-start gap-3 rounded-lg border px-3.5 py-3 shadow-xl shadow-black/50 transition-all',
              variant === 'success' &&
                'border-emerald-500/30 bg-[#131817] text-[#E6F4EE]',
              variant === 'error' &&
                'border-rose-500/30 bg-[#1B1417] text-[#F9E4E7]',
              variant === 'info' &&
                'border-[#2D3140] bg-[#161922] text-[#F1F3F9]',
            )}
          >
            <div className="mt-0.5 shrink-0">
              {variant === 'success' && (
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              )}
              {variant === 'error' && (
                <AlertCircle className="h-4 w-4 text-rose-400" />
              )}
              {variant === 'info' && (
                <Info className="h-4 w-4 text-indigo-400" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium leading-snug">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-[11px] leading-relaxed text-[#9CA3B8]">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="rounded p-0.5 text-[#7A8194] transition-colors hover:bg-white/5 hover:text-[#F1F3F9]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
