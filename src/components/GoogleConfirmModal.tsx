import { useEffect } from 'react';
import { AlertTriangle, Calendar, X } from 'lucide-react';
import { formatDateRangePT } from '../utils/formatters';

export interface GoogleMutationPreview {
  action: 'create' | 'update' | 'delete';
  title: string;
  description: string;
  items: { id: string; title: string; date: string; endDate?: string }[];
  confirmLabel: string;
  cancelLabel?: string;
}

interface GoogleConfirmModalProps {
  pending: GoogleMutationPreview | null;
  isProcessing: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function GoogleConfirmModal({
  pending,
  isProcessing,
  onConfirm,
  onCancel,
}: GoogleConfirmModalProps) {
  useEffect(() => {
    if (!pending) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isProcessing) onCancel();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [pending, isProcessing, onCancel]);

  if (!pending) return null;

  const isDelete = pending.action === 'delete';

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="google-confirm-title"
      onClick={() => !isProcessing && onCancel()}
    >
      <div
        className="w-full max-w-md bg-white border border-[#E2E8F0] rounded-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {isDelete ? (
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
            ) : (
              <Calendar className="w-4 h-4 text-[#0F172A] shrink-0" aria-hidden="true" />
            )}
            <h2 id="google-confirm-title" className="text-base font-semibold text-[#0F172A]">
              {pending.title}
            </h2>
          </div>
          <button
            type="button"
            disabled={isProcessing}
            onClick={onCancel}
            aria-label="Cancelar"
            className="p-1.5 rounded-lg text-slate-400 hover:text-[#0F172A] hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-sm text-slate-700 leading-relaxed">
            {pending.description}
          </p>

          {pending.items.length > 0 && (
            <div className="max-h-48 overflow-y-auto border border-[#E2E8F0] rounded-lg divide-y divide-slate-100">
              {pending.items.map((item) => (
                <div
                  key={item.id}
                  className="px-3 py-2 flex items-center justify-between gap-3 text-xs"
                >
                  <span className="font-medium text-[#0F172A] truncate">
                    {item.title}
                  </span>
                  <span className="text-slate-500 tabular-nums shrink-0">
                    {formatDateRangePT(item.date, item.endDate)}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-100">
            <button
              type="button"
              disabled={isProcessing}
              onClick={onCancel}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-[#E2E8F0] rounded-lg hover:bg-slate-50 disabled:opacity-40 transition-colors cursor-pointer"
            >
              {pending.cancelLabel || 'Cancelar'}
            </button>
            <button
              type="button"
              disabled={isProcessing}
              onClick={onConfirm}
              className={`px-4 py-2 text-sm font-medium text-white rounded-lg disabled:opacity-50 transition-colors cursor-pointer ${
                isDelete
                  ? 'bg-red-600 hover:bg-red-700'
                  : 'bg-[#0F172A] hover:bg-slate-800'
              }`}
            >
              {isProcessing ? 'A processar...' : pending.confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
