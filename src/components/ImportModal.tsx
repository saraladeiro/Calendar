import { useEffect } from 'react';
import { Upload, X } from 'lucide-react';
import type { CalendarEvent } from '../types/calendar';

interface ImportModalProps {
  pendingImport: CalendarEvent[] | null;
  onCancel: () => void;
  onMerge: () => void;
  onReplace: () => void;
}

export function ImportModal({
  pendingImport,
  onCancel,
  onMerge,
  onReplace,
}: ImportModalProps) {
  useEffect(() => {
    if (!pendingImport) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [pendingImport, onCancel]);

  if (!pendingImport) return null;

  const years = Array.from(
    new Set(pendingImport.map((e) => e.date.slice(0, 4)))
  ).sort();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/30 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md bg-white border border-[#E2E8F0] rounded-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Upload className="w-4 h-4 text-[#0F172A]" aria-hidden="true" />
            <h2 id="import-modal-title" className="text-base font-semibold text-[#0F172A]">
              Importar Cópia de Segurança
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancelar importação"
            className="p-1.5 rounded-lg text-slate-400 hover:text-[#0F172A] hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-sm text-slate-700 leading-relaxed">
            Foram encontrados{' '}
            <strong className="font-semibold text-[#0F172A] tabular-nums">
              {pendingImport.length}
            </strong>{' '}
            {pendingImport.length === 1 ? 'evento válido' : 'eventos válidos'} no ficheiro
            {years.length > 0 ? ` (${years.join(', ')})` : ''}.
          </p>
          <p className="text-xs text-slate-500 leading-relaxed">
            Escolha se pretende adicionar estes eventos ao histórico atual (sem duplicar IDs existentes) ou substituir todos os dados guardados.
          </p>

          <div className="pt-2 flex flex-col gap-2">
            <button
              type="button"
              onClick={onMerge}
              className="w-full px-4 py-2.5 text-sm font-medium text-white bg-[#0F172A] rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Adicionar aos dados existentes
            </button>
            <button
              type="button"
              onClick={onReplace}
              className="w-full px-4 py-2.5 text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 transition-colors cursor-pointer"
            >
              Substituir todos os dados atuais
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="w-full px-4 py-2 text-sm font-medium text-slate-600 hover:text-[#0F172A] transition-colors cursor-pointer"
            >
              Cancelar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
