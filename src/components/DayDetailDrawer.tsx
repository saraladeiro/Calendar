import { useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  Plus,
  Trash2,
  Trophy,
  Users,
  Waves,
  X,
} from 'lucide-react';
import type { CalendarEvent } from '../types/calendar';
import { EVENT_TYPE_THEME } from '../utils/eventTypeTheme';
import {
  formatCurrencyEUR,
  formatDatePT,
  formatDateRangePT,
  formatLongDatePT,
  getEventDayCount,
  getTodayISO,
  parseDatePTInput,
} from '../utils/formatters';

interface DayDetailDrawerProps {
  date: string | null;
  events: CalendarEvent[];
  onClose: () => void;
  onAddEvent: (date: string) => void;
  onEditEvent: (event: CalendarEvent) => void;
  onDeleteEvent: (id: string) => void;
  onToggleStatus: (id: string) => void;
  onUpdatePaidDate: (id: string, paidDate: string) => void;
}

export function DayDetailDrawer({
  date,
  events,
  onClose,
  onAddEvent,
  onEditEvent,
  onDeleteEvent,
  onToggleStatus,
  onUpdatePaidDate,
}: DayDetailDrawerProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editingPaidId, setEditingPaidId] = useState<string | null>(null);
  const [paidDateDraft, setPaidDateDraft] = useState('');
  const [paidDateError, setPaidDateError] = useState(false);

  useEffect(() => {
    setConfirmDeleteId(null);
    setEditingPaidId(null);
  }, [date]);

  const startEditPaidDate = (ev: CalendarEvent) => {
    setEditingPaidId(ev.id);
    setPaidDateDraft(formatDatePT(ev.paidDate || getTodayISO()));
    setPaidDateError(false);
  };

  const commitPaidDate = (id: string) => {
    const iso = parseDatePTInput(paidDateDraft);
    if (!iso) {
      setPaidDateError(true);
      return;
    }
    onUpdatePaidDate(id, iso);
    setEditingPaidId(null);
    setPaidDateError(false);
  };

  useEffect(() => {
    if (!date) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [date, onClose]);

  if (!date) return null;

  const billableEvents = events.filter((ev) => ev.type !== 'Reunião');
  const dayTotal = billableEvents.reduce((sum, ev) => sum + ev.amount, 0);
  const dayPaid = billableEvents
    .filter((ev) => ev.status === 'Pago')
    .reduce((sum, ev) => sum + ev.amount, 0);
  const dayPending = billableEvents
    .filter((ev) => ev.status === 'Pendente')
    .reduce((sum, ev) => sum + ev.amount, 0);

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-slate-900/25 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="day-drawer-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white h-full border-l border-[#E2E8F0] flex flex-col justify-between overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#E2E8F0] flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500">Detalhe do dia</p>
            <h2
              id="day-drawer-title"
              className="mt-1 text-lg font-semibold text-[#0F172A]"
            >
              {formatLongDatePT(date)}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar detalhe do dia"
            className="p-1.5 rounded-lg text-slate-400 hover:text-[#0F172A] hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {events.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <div className="mx-auto w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-500">
                <Calendar className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#0F172A]">
                  Sem eventos neste dia
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Adicione um jogo, reunião ou torneio para esta data.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onAddEvent(date)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#0F172A] rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Adicionar evento neste dia</span>
              </button>
            </div>
          ) : (
            <>
              {/* Day Financial Mini-Summary (when billable events exist) */}
              {billableEvents.length > 0 && (
                <div className="grid grid-cols-3 gap-2 pb-4 border-b border-slate-100 text-xs tabular-nums">
                  <div>
                    <span className="text-slate-500 block">Total do dia</span>
                    <span className="text-sm font-semibold text-[#0F172A]">
                      {formatCurrencyEUR(dayTotal)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Recebido</span>
                    <span className="text-sm font-semibold text-[#047857]">
                      {formatCurrencyEUR(dayPaid)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Pendente</span>
                    <span className="text-sm font-semibold text-[#92400E]">
                      {formatCurrencyEUR(dayPending)}
                    </span>
                  </div>
                </div>
              )}

              {/* Events List */}
              <div className="divide-y divide-slate-100">
                {events.map((ev) => {
                  const isMeeting = ev.type === 'Reunião';
                  const isPaid = ev.status === 'Pago';
                  const isConfirming = confirmDeleteId === ev.id;
                  const theme = EVENT_TYPE_THEME[ev.type];
                  const TypeIcon =
                    ev.type === 'Jogo'
                      ? Trophy
                      : ev.type === 'Torneio'
                        ? Waves
                        : Users;

                  return (
                    <div key={ev.id} className="py-4 first:pt-0 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className={`flex items-center gap-1.5 text-xs font-medium ${theme.textClass}`}>
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${theme.dotClass}`}
                              aria-hidden="true"
                            />
                            <TypeIcon className={`w-3.5 h-3.5 ${theme.iconClass}`} aria-hidden="true" />
                            <span>{ev.type}</span>
                          </div>
                          <h3 className="text-sm font-semibold text-[#0F172A]">
                            {ev.title}
                          </h3>
                          {ev.endDate && ev.endDate > ev.date && (
                            <p className="text-xs text-slate-500 tabular-nums">
                              {formatDateRangePT(ev.date, ev.endDate)} ·{' '}
                              {getEventDayCount(ev.date, ev.endDate)} dias
                            </p>
                          )}
                        </div>
                        {!isMeeting && (
                          <span
                            className={`text-sm font-semibold tabular-nums shrink-0 ${
                              isPaid ? 'text-[#047857]' : 'text-[#0F172A]'
                            }`}
                          >
                            {formatCurrencyEUR(ev.amount)}
                          </span>
                        )}
                      </div>

                      {ev.notes && (
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {ev.notes}
                        </p>
                      )}

                      <div className="flex items-start justify-between gap-2 pt-1">
                        {isMeeting ? (
                          <span className="text-xs text-slate-400">
                            Sem valor financeiro
                          </span>
                        ) : (
                          <div className="space-y-1">
                            <button
                              type="button"
                              onClick={() => {
                                if (editingPaidId === ev.id) setEditingPaidId(null);
                                onToggleStatus(ev.id);
                              }}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                                isPaid
                                  ? 'bg-emerald-50 text-[#065F46] border-emerald-200 hover:bg-emerald-100'
                                  : 'bg-[#FEF9E7] text-[#78350F] border-[#f2bf3f] hover:bg-[#FEF3C7]'
                              }`}
                            >
                              {isPaid ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#059669]" aria-hidden="true" />
                              ) : (
                                <Clock className="w-3.5 h-3.5 text-[#D99B16]" aria-hidden="true" />
                              )}
                              <span>
                                {isPaid ? 'Pago (alterar)' : 'Pendente (marcar pago)'}
                              </span>
                            </button>

                            {isPaid && (
                              <div>
                                {editingPaidId === ev.id ? (
                                  <div className="flex items-center gap-1">
                                    <input
                                      type="text"
                                      inputMode="numeric"
                                      value={paidDateDraft}
                                      onChange={(e) => {
                                        setPaidDateDraft(e.target.value);
                                        setPaidDateError(false);
                                      }}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                          e.preventDefault();
                                          commitPaidDate(ev.id);
                                        } else if (e.key === 'Escape') {
                                          setEditingPaidId(null);
                                        }
                                      }}
                                      placeholder="dd/mm/aaaa"
                                      aria-label="Dia em que foi pago"
                                      className={`w-24 px-1.5 py-1 text-xs tabular-nums bg-white border rounded ${
                                        paidDateError ? 'border-red-500' : 'border-[#E2E8F0]'
                                      } focus:outline-none focus:ring-1 focus:ring-[#0F172A]`}
                                    />
                                    <button
                                      type="button"
                                      onClick={() => commitPaidDate(ev.id)}
                                      aria-label="Guardar dia de pagamento"
                                      className="p-1 text-[#047857] hover:bg-emerald-50 rounded cursor-pointer"
                                    >
                                      <Check className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingPaidId(null)}
                                      aria-label="Cancelar"
                                      className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => startEditPaidDate(ev)}
                                    title="Clique para alterar o dia de pagamento"
                                    className="block text-[11px] text-slate-500 hover:text-[#0F172A] hover:underline underline-offset-2 tabular-nums cursor-pointer"
                                  >
                                    {ev.paidDate
                                      ? `Pago em ${formatDatePT(ev.paidDate)}`
                                      : 'Definir dia pago'}
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        {isConfirming ? (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteEvent(ev.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2.5 py-1 text-xs font-medium text-white bg-red-600 rounded hover:bg-red-700 cursor-pointer"
                            >
                              Apagar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 text-xs font-medium text-slate-600 hover:text-[#0F172A] cursor-pointer"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEditEvent(ev)}
                              aria-label={`Editar ${ev.title}`}
                              className="p-1.5 text-slate-500 hover:text-[#0F172A] hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(ev.id)}
                              aria-label={`Apagar ${ev.title}`}
                              className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[#E2E8F0] bg-slate-50 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-[#E2E8F0] rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
          >
            Fechar
          </button>
          <button
            type="button"
            onClick={() => onAddEvent(date)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#0F172A] rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Novo Evento</span>
          </button>
        </div>
      </div>
    </div>
  );
}
