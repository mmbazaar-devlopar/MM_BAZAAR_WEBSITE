import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import type { ToastMessage } from '../types/store';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-[72px] md:bottom-5 right-4 md:right-5 z-50 flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.tone === 'success'
            ? CheckCircle2
            : toast.tone === 'error'
              ? AlertCircle
              : Info;
        const accentClass =
          toast.tone === 'success'
            ? 'text-[#216E4E]'
            : toast.tone === 'error'
              ? 'text-[#9B2C2C]'
              : 'text-[#8A6934]';

        return (
          <div
            key={toast.id}
            role={toast.tone === 'error' ? 'alert' : 'status'}
            className="pointer-events-auto flex items-center justify-between gap-3 rounded-xl border border-[#E8E0D4] bg-white/95 backdrop-blur-md pl-4 pr-2 py-2.5 shadow-[0_12px_32px_-8px_rgba(31,25,21,0.18)] text-sm text-[#1F1915]"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${accentClass}`} />
              <span className="leading-snug">{toast.text}</span>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-[#6F6358] hover:text-[#1F1915] hover:bg-[#F3EFE8] transition-colors shrink-0"
              aria-label="বার্তা বন্ধ করুন"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
