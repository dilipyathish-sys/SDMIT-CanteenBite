import React from 'react';
import { CheckCircle2, Flame, Info, X, AlertTriangle } from 'lucide-react';
import { ToastNotification } from '../types/order';

interface ToastContainerProps {
  toasts: ToastNotification[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0"
    >
      {toasts.map((toast) => {
        const iconMap = {
          success: <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />,
          urgent: <Flame className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />,
          error: <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />,
          info: <Info className="w-4 h-4 text-orange-600 dark:text-orange-400 shrink-0" />,
        };

        return (
          <div
            key={toast.id}
            role="status"
            className="pointer-events-auto animate-toast-in bg-white dark:bg-[#14241D] border border-slate-200 dark:border-emerald-800 rounded-xl shadow-lg p-3.5 flex items-start gap-3"
          >
            <div className="mt-0.5">{iconMap[toast.variant]}</div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">{toast.title}</p>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-snug">
                {toast.message}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Close notification"
              className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-0.5 rounded"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
