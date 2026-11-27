import { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Clock, Trophy, Users, Waves, X } from 'lucide-react';
import type { CalendarEvent, EventType, PaymentStatus } from '../types/calendar';
import { EVENT_TYPE_THEME } from '../utils/eventTypeTheme';
import { formatDatePT, getEventDayCount, getTodayISO } from '../utils/formatters';

interface EventFormModalProps {
  isOpen: boolean;
  editingEvent: CalendarEvent | null;
  defaultDate: string | null;
  onClose: () => void;
  onSave: (data: {
    id?: string;
    date: string;
    endDate?: string;
    title: string;
    type: EventType;
    amount: number;
    status: PaymentStatus;
    notes: string;
  }) => void;
}

const EVENT_TYPES: { value: EventType; label: string; icon: typeof Trophy }[] = [
  { value: 'Jogo', label: 'Jogo', icon: Trophy },
  { value: 'Reunião', label: 'Reunião', icon: Users },
  { value: 'Torneio', label: 'Torneio', icon: Waves },
];

function parseDatePTInput(raw: string): string | null {
  const match = raw.trim().match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2}|\d{4})$/);
  if (!match) return null;

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = match[3].length === 2 ? 2000 + Number(match[3]) : Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1900 || year > 2100) {
    return null;
  }

  const candidate = new Date(year, month - 1, day);
  if (
    candidate.getFullYear() !== year ||
    candidate.getMonth() !== month - 1 ||
    candidate.getDate() !== day
  ) {
    return null;
  }

  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function EventFormModal({
  isOpen,
  editingEvent,
  defaultDate,
  onClose,
  onSave,
}: EventFormModalProps) {
  const [dateInput, setDateInput] = useState(() => formatDatePT(getTodayISO()));
  const [endDateInput, setEndDateInput] = useState('');
  const [title, setTitle] = useState('');
  const [type, setType] = useState<EventType>('Jogo');
  const [amountStr, setAmountStr] = useState('');
  const [status, setStatus] = useState<PaymentStatus>('Pendente');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const isMeeting = type === 'Reunião';
  const parsedStartIso = parseDatePTInput(dateInput);
  const parsedEndIso = endDateInput.trim() ? parseDatePTInput(endDateInput) : null;
  const parsedIsoForStartPicker = parsedStartIso ?? getTodayISO();
  const parsedIsoForEndPicker = parsedEndIso ?? parsedIsoForStartPicker;

  const daySpanCount =
    parsedStartIso && parsedEndIso && parsedEndIso > parsedStartIso
      ? getEventDayCount(parsedStartIso, parsedEndIso)
      : 1;

  useEffect(() => {
    if (!isOpen) return;
    if (editingEvent) {
      setDateInput(formatDatePT(editingEvent.date));
      setEndDateInput(
        editingEvent.endDate && editingEvent.endDate > editingEvent.date
          ? formatDatePT(editingEvent.endDate)
          : ''
      );
      setTitle(editingEvent.title);
      setType(editingEvent.type);
      setAmountStr(
        editingEvent.type === 'Reunião' || editingEvent.amount === 0
          ? ''
          : String(editingEvent.amount)
      );
      setStatus(editingEvent.status);
      setNotes(editingEvent.notes);
    } else {
      setDateInput(formatDatePT(defaultDate || getTodayISO()));
      setEndDateInput('');
      setTitle('');
      setType('Jogo');
      setAmountStr('');
      setStatus('Pendente');
      setNotes('');
    }
    setError(null);
  }, [isOpen, editingEvent, defaultDate]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleDateBlur = () => {
    const iso = parseDatePTInput(dateInput);
    if (iso) {
      setDateInput(formatDatePT(iso));
    }
  };

  const handleEndDateBlur = () => {
    if (!endDateInput.trim()) return;
    const iso = parseDatePTInput(endDateInput);
    if (iso) {
      setEndDateInput(formatDatePT(iso));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const isoStart = parseDatePTInput(dateInput);
    if (!isoStart) {
      setError('Indique uma data de início válida no formato dd/mm/aaaa (ex.: 27/11/2026).');
      return;
    }

    let isoEnd: string | undefined;
    if (endDateInput.trim() !== '') {
      const parsedEnd = parseDatePTInput(endDateInput);
      if (!parsedEnd) {
        setError('Indique uma data de fim válida no formato dd/mm/aaaa.');
        return;
      }
      if (parsedEnd < isoStart) {
        setError('A data de fim deve ser igual ou posterior à data de início.');
        return;
      }
      if (parsedEnd > isoStart) {
        isoEnd = parsedEnd;
      }
    }

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('Indique o título do jogo, reunião ou torneio.');
      return;
    }

    if (isMeeting) {
      onSave({
        id: editingEvent?.id,
        date: isoStart,
        endDate: isoEnd,
        title: trimmedTitle,
        type,
        amount: 0,
        status: 'Pago',
        notes: notes.trim(),
      });
      return;
    }

    const trimmedAmount = amountStr.replace(',', '.').trim();
    let parsedAmount = 0;
    if (trimmedAmount !== '') {
      const candidate = Number(trimmedAmount);
      if (!Number.isFinite(candidate)) {
        setError('Indique um valor numérico válido em euros.');
        return;
      }
      parsedAmount = Math.round(candidate * 100) / 100;
    }

    onSave({
      id: editingEvent?.id,
      date: isoStart,
      endDate: isoEnd,
      title: trimmedTitle,
      type,
      amount: parsedAmount,
      status,
      notes: notes.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/30 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-form-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white border border-[#E2E8F0] rounded-xl overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between shrink-0">
          <h2 id="event-form-title" className="text-base font-semibold text-[#0F172A]">
            {editingEvent ? 'Editar Evento' : 'Registar Novo Evento'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar formulário"
            className="p-1.5 rounded-lg text-slate-400 hover:text-[#0F172A] hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {error && (
            <div
              role="alert"
              className="p-3 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg"
            >
              {error}
            </div>
          )}

          <div>
            <span className="block text-xs font-medium text-slate-700 mb-1.5">
              Tipo de evento
            </span>
            <div className="grid grid-cols-3 gap-2">
              {EVENT_TYPES.map((item) => {
                const Icon = item.icon;
                const active = type === item.value;
                const theme = EVENT_TYPE_THEME[item.value];
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setType(item.value)}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? theme.activeButtonClass
                        : 'bg-white text-slate-700 border-[#E2E8F0] hover:bg-slate-50'
                    }`}
                  >
                    <Icon
                      className={`w-3.5 h-3.5 shrink-0 ${
                        active ? theme.iconClass : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="event-date"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Data de início (dd/mm/aaaa)
              </label>
              <div className="relative">
                <input
                  id="event-date"
                  type="text"
                  inputMode="numeric"
                  value={dateInput}
                  onChange={(e) => setDateInput(e.target.value)}
                  onBlur={handleDateBlur}
                  placeholder="dd/mm/aaaa"
                  required
                  className="w-full pl-3 pr-10 py-2 text-sm text-[#0F172A] bg-white border border-[#E2E8F0] rounded-lg tabular-nums placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F172A]"
                />
                <div
                  className="absolute inset-y-0 right-0 w-9 flex items-center justify-center text-slate-400 hover:text-[#0F172A]"
                  title="Selecionar data de início no calendário"
                >
                  <Calendar className="w-4 h-4 pointer-events-none" aria-hidden="true" />
                  <input
                    type="date"
                    aria-label="Escolher data de início no calendário"
                    value={parsedIsoForStartPicker}
                    onChange={(e) => {
                      if (e.target.value) {
                        setDateInput(formatDatePT(e.target.value));
                      }
                    }}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="event-end-date"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Data de fim (opcional)
              </label>
              <div className="relative">
                <input
                  id="event-end-date"
                  type="text"
                  inputMode="numeric"
                  value={endDateInput}
                  onChange={(e) => setEndDateInput(e.target.value)}
                  onBlur={handleEndDateBlur}
                  placeholder="dd/mm/aaaa (se vários dias)"
                  className="w-full pl-3 pr-10 py-2 text-sm text-[#0F172A] bg-white border border-[#E2E8F0] rounded-lg tabular-nums placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F172A]"
                />
                <div
                  className="absolute inset-y-0 right-0 w-9 flex items-center justify-center text-slate-400 hover:text-[#0F172A]"
                  title="Selecionar data de fim no calendário"
                >
                  <Calendar className="w-4 h-4 pointer-events-none" aria-hidden="true" />
                  <input
                    type="date"
                    aria-label="Escolher data de fim no calendário"
                    min={parsedIsoForStartPicker}
                    value={parsedIsoForEndPicker}
                    onChange={(e) => {
                      if (e.target.value) {
                        setEndDateInput(formatDatePT(e.target.value));
                      }
                    }}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                </div>
              </div>
              {daySpanCount > 1 && (
                <p className="mt-1 text-[11px] font-medium text-[#0369A1] tabular-nums">
                  Evento de {daySpanCount} dias
                </p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="event-title"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Título
            </label>
            <input
              id="event-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                isMeeting
                  ? 'Ex.: Reunião Técnica Conselho de Arbitragem'
                  : 'Ex.: Torneio Regional Sub-17'
              }
              required
              autoFocus
              className="w-full px-3 py-2 text-sm text-[#0F172A] bg-white border border-[#E2E8F0] rounded-lg placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F172A]"
            />
          </div>

          {!isMeeting && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="event-amount"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Valor (€) (opcional)
                </label>
                <input
                  id="event-amount"
                  type="number"
                  step="0.01"
                  value={amountStr}
                  onChange={(e) => setAmountStr(e.target.value)}
                  placeholder="Ex.: 120,00"
                  className="w-full px-3 py-2 text-sm text-[#0F172A] bg-white border border-[#E2E8F0] rounded-lg tabular-nums placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F172A]"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Opcional. Use valor negativo para despesa.
                </p>
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-700 mb-1.5">
                  Estado de pagamento
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setStatus('Pago')}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      status === 'Pago'
                        ? 'bg-emerald-50 text-[#065F46] border-[#059669]'
                        : 'bg-white text-slate-700 border-[#E2E8F0] hover:bg-slate-50'
                    }`}
                  >
                    <CheckCircle2
                      className={`w-3.5 h-3.5 ${
                        status === 'Pago' ? 'text-[#059669]' : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span>Pago</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatus('Pendente')}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      status === 'Pendente'
                        ? 'bg-[#FEF9E7] text-[#78350F] border-[#f2bf3f]'
                        : 'bg-white text-slate-700 border-[#E2E8F0] hover:bg-slate-50'
                    }`}
                  >
                    <Clock
                      className={`w-3.5 h-3.5 ${
                        status === 'Pendente' ? 'text-[#D99B16]' : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span>Pendente</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="event-notes"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Notas (opcional)
            </label>
            <textarea
              id="event-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Local, função, deslocação ou observações..."
              className="w-full px-3 py-2 text-sm text-[#0F172A] bg-white border border-[#E2E8F0] rounded-lg placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F172A] resize-none"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-[#E2E8F0] rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-[#0F172A] rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {editingEvent ? 'Guardar Alterações' : 'Guardar Evento'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
