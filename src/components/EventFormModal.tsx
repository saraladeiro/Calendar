import { useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Trophy,
  Users,
  Waves,
  X,
} from 'lucide-react';
import type { CalendarEvent, EventType, PaymentStatus } from '../types/calendar';
import { EVENT_TYPE_THEME } from '../utils/eventTypeTheme';
import {
  MONTHS_PT,
  WEEKDAYS_SHORT_PT,
  formatDatePT,
  formatDateRangePT,
  getDaysInMonth,
  getEventDayCount,
  getFirstWeekdayMondayOffset,
  getTodayISO,
  parseDatePTInput,
  toISODate,
} from '../utils/formatters';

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
    paidDate?: string;
    notes: string;
  }) => void;
}

const EVENT_TYPES: { value: EventType; label: string; icon: typeof Trophy }[] = [
  { value: 'Jogo', label: 'Jogo', icon: Trophy },
  { value: 'Reunião', label: 'Reunião', icon: Users },
  { value: 'Torneio', label: 'Torneio', icon: Waves },
];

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
  const [paidDateInput, setPaidDateInput] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [calendarTarget, setCalendarTarget] = useState<'start' | 'end'>('start');
  const [calendarYear, setCalendarYear] = useState<number>(() => new Date().getFullYear());
  const [calendarMonth, setCalendarMonth] = useState<number>(() => new Date().getMonth());
  const [isPaidCalOpen, setIsPaidCalOpen] = useState(false);
  const [paidCalYear, setPaidCalYear] = useState<number>(() => new Date().getFullYear());
  const [paidCalMonth, setPaidCalMonth] = useState<number>(() => new Date().getMonth());

  const isMeeting = type === 'Reunião';
  const parsedStartIso = parseDatePTInput(dateInput);
  const parsedEndIso = endDateInput.trim() ? parseDatePTInput(endDateInput) : null;
  const parsedPaidIso = paidDateInput.trim() ? parseDatePTInput(paidDateInput) : null;
  const todayISO = getTodayISO();

  const daySpanCount =
    parsedStartIso && parsedEndIso && parsedEndIso > parsedStartIso
      ? getEventDayCount(parsedStartIso, parsedEndIso)
      : 1;

  useEffect(() => {
    if (!isOpen) return;
    const initialStart = editingEvent ? editingEvent.date : defaultDate || getTodayISO();
    const [sy, sm] = initialStart.split('-').map(Number);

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
      setPaidDateInput(
        editingEvent.type !== 'Reunião' &&
          editingEvent.status === 'Pago' &&
          editingEvent.paidDate
          ? formatDatePT(editingEvent.paidDate)
          : ''
      );
      setNotes(editingEvent.notes);
    } else {
      setDateInput(formatDatePT(initialStart));
      setEndDateInput('');
      setTitle('');
      setType('Jogo');
      setAmountStr('');
      setStatus('Pendente');
      setPaidDateInput('');
      setNotes('');
    }
    if (sy && sm) {
      setCalendarYear(sy);
      setCalendarMonth(sm - 1);
    }
    const [ty, tm] = getTodayISO().split('-').map(Number);
    if (ty && tm) {
      setPaidCalYear(ty);
      setPaidCalMonth(tm - 1);
    }
    setIsCalendarOpen(false);
    setIsPaidCalOpen(false);
    setCalendarTarget('start');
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

  const openCalendarFor = (target: 'start' | 'end') => {
    if (isCalendarOpen && calendarTarget === target) {
      setIsCalendarOpen(false);
      return;
    }
    const anchorIso =
      target === 'end'
        ? parsedEndIso || parsedStartIso || todayISO
        : parsedStartIso || todayISO;
    const [y, m] = anchorIso.split('-').map(Number);
    if (y && m) {
      setCalendarYear(y);
      setCalendarMonth(m - 1);
    }
    setCalendarTarget(target);
    setIsCalendarOpen(true);
  };

  const handlePrevCalendarMonth = () => {
    if (calendarMonth === 0) {
      setCalendarYear((y) => y - 1);
      setCalendarMonth(11);
    } else {
      setCalendarMonth((m) => m - 1);
    }
  };

  const handleNextCalendarMonth = () => {
    if (calendarMonth === 11) {
      setCalendarYear((y) => y + 1);
      setCalendarMonth(0);
    } else {
      setCalendarMonth((m) => m + 1);
    }
  };

  const handleJumpToToday = () => {
    const [y, m] = todayISO.split('-').map(Number);
    if (y && m) {
      setCalendarYear(y);
      setCalendarMonth(m - 1);
    }
  };

  const handleCalendarDayClick = (iso: string) => {
    if (calendarTarget === 'start') {
      setDateInput(formatDatePT(iso));
      if (parsedEndIso && parsedEndIso <= iso) {
        setEndDateInput('');
      }
      setCalendarTarget('end');
    } else {
      if (!parsedStartIso || iso < parsedStartIso) {
        setDateInput(formatDatePT(iso));
        setEndDateInput('');
      } else if (iso === parsedStartIso) {
        setEndDateInput('');
      } else {
        setEndDateInput(formatDatePT(iso));
      }
    }
  };

  const handlePaidDateBlur = () => {
    if (!paidDateInput.trim()) return;
    const iso = parseDatePTInput(paidDateInput);
    if (iso) {
      setPaidDateInput(formatDatePT(iso));
    }
  };

  const togglePaidCalendar = () => {
    if (!isPaidCalOpen) {
      const anchor = parsedPaidIso || todayISO;
      const [y, m] = anchor.split('-').map(Number);
      if (y && m) {
        setPaidCalYear(y);
        setPaidCalMonth(m - 1);
      }
    }
    setIsPaidCalOpen((prev) => !prev);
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

    let isoPaid: string | undefined;
    if (status === 'Pago' && paidDateInput.trim() !== '') {
      const parsedPaid = parseDatePTInput(paidDateInput);
      if (!parsedPaid) {
        setError('Indique um dia de pagamento válido no formato dd/mm/aaaa.');
        return;
      }
      isoPaid = parsedPaid;
    }

    onSave({
      id: editingEvent?.id,
      date: isoStart,
      endDate: isoEnd,
      title: trimmedTitle,
      type,
      amount: parsedAmount,
      status,
      ...(status === 'Pago' && isoPaid ? { paidDate: isoPaid } : {}),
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

          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="event-date"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Data de início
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
                  <button
                    type="button"
                    onClick={() => openCalendarFor('start')}
                    aria-expanded={isCalendarOpen && calendarTarget === 'start'}
                    aria-label="Abrir calendário para data de início"
                    title="Selecionar data de início no calendário"
                    className={`absolute inset-y-1 right-1 w-8 flex items-center justify-center rounded-md transition-colors cursor-pointer ${
                      isCalendarOpen && calendarTarget === 'start'
                        ? 'bg-[#0F172A] text-white'
                        : 'text-slate-400 hover:text-[#0F172A] hover:bg-slate-100'
                    }`}
                  >
                    <Calendar className="w-4 h-4" aria-hidden="true" />
                  </button>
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
                    placeholder="dd/mm/aaaa"
                    className={`w-full pl-3 py-2 text-sm text-[#0F172A] bg-white border border-[#E2E8F0] rounded-lg tabular-nums placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F172A] ${
                      endDateInput ? 'pr-16' : 'pr-10'
                    }`}
                  />
                  <div className="absolute inset-y-1 right-1 flex items-center gap-0.5">
                    {endDateInput && (
                      <button
                        type="button"
                        onClick={() => setEndDateInput('')}
                        aria-label="Limpar data de fim"
                        title="Limpar data de fim"
                        className="w-7 h-7 flex items-center justify-center rounded-md text-slate-400 hover:text-[#0F172A] hover:bg-slate-100 transition-colors cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openCalendarFor('end')}
                      aria-expanded={isCalendarOpen && calendarTarget === 'end'}
                      aria-label="Abrir calendário para data de fim"
                      title="Selecionar data de fim no calendário"
                      className={`w-8 h-7 flex items-center justify-center rounded-md transition-colors cursor-pointer ${
                        isCalendarOpen && calendarTarget === 'end'
                          ? 'bg-[#0F172A] text-white'
                          : 'text-slate-400 hover:text-[#0F172A] hover:bg-slate-100'
                      }`}
                    >
                      <Calendar className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                {daySpanCount > 1 && (
                  <p className="mt-1 text-[11px] font-medium text-[#0369A1] tabular-nums">
                    Evento de {daySpanCount} dias
                  </p>
                )}
              </div>
            </div>

            {isCalendarOpen && (
              <div
                aria-label="Seletor de datas no calendário"
                className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3.5 space-y-3"
              >
                {/* Calendar Header: Target Switch + Month Navigation */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#E2E8F0]">
                  <div className="inline-flex items-center gap-1 p-0.5 bg-slate-200/70 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setCalendarTarget('start')}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        calendarTarget === 'start'
                          ? 'bg-white text-[#0F172A] shadow-xs'
                          : 'text-slate-600 hover:text-[#0F172A]'
                      }`}
                    >
                      Início
                    </button>
                    <button
                      type="button"
                      onClick={() => setCalendarTarget('end')}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        calendarTarget === 'end'
                          ? 'bg-white text-[#0F172A] shadow-xs'
                          : 'text-slate-600 hover:text-[#0F172A]'
                      }`}
                    >
                      Fim (multi-dia)
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handleJumpToToday}
                      className="px-2 py-1 text-xs font-medium text-slate-600 hover:text-[#0F172A] hover:bg-white rounded-md transition-colors cursor-pointer"
                    >
                      Hoje
                    </button>
                    <button
                      type="button"
                      onClick={handlePrevCalendarMonth}
                      aria-label="Mês anterior"
                      className="p-1.5 rounded-md border border-[#E2E8F0] bg-white text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <span className="min-w-[110px] text-center text-xs font-semibold text-[#0F172A] tabular-nums">
                      {MONTHS_PT[calendarMonth]} {calendarYear}
                    </span>
                    <button
                      type="button"
                      onClick={handleNextCalendarMonth}
                      aria-label="Próximo mês"
                      className="p-1.5 rounded-md border border-[#E2E8F0] bg-white text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Weekday Header */}
                <div className="grid grid-cols-7 gap-1">
                  {WEEKDAYS_SHORT_PT.map((dayLabel) => (
                    <div
                      key={dayLabel}
                      className="text-center text-[11px] font-medium text-slate-500 py-0.5"
                    >
                      {dayLabel}
                    </div>
                  ))}
                </div>

                {/* Days Grid */}
                <div className="grid grid-cols-7 gap-1">
                  {(() => {
                    const daysInMonth = getDaysInMonth(calendarYear, calendarMonth);
                    const offset = getFirstWeekdayMondayOffset(calendarYear, calendarMonth);
                    const effectiveEnd =
                      parsedStartIso && parsedEndIso && parsedEndIso > parsedStartIso
                        ? parsedEndIso
                        : null;

                    return (
                      <>
                        {Array.from({ length: offset }).map((_, emptyIdx) => (
                          <div key={`cal-empty-${emptyIdx}`} className="h-8" />
                        ))}

                        {Array.from({ length: daysInMonth }).map((_, dayIdx) => {
                          const day = dayIdx + 1;
                          const iso = toISODate(calendarYear, calendarMonth, day);
                          const isStart = parsedStartIso === iso;
                          const isEnd = effectiveEnd === iso;
                          const isInRange =
                            Boolean(parsedStartIso && effectiveEnd) &&
                            iso > parsedStartIso! &&
                            iso < effectiveEnd!;
                          const isToday = iso === todayISO;

                          let dayClass =
                            'bg-white text-slate-700 border border-transparent hover:border-[#E2E8F0] hover:bg-slate-100';

                          if (isStart || isEnd) {
                            dayClass =
                              'bg-[#0F172A] text-white border border-[#0F172A] font-semibold';
                          } else if (isInRange) {
                            dayClass =
                              'bg-slate-200/80 text-[#0F172A] border border-slate-300 font-medium hover:bg-slate-200';
                          } else if (isToday) {
                            dayClass =
                              'bg-white text-[#0F172A] border border-[#0F172A] font-semibold hover:bg-slate-100';
                          }

                          return (
                            <button
                              key={iso}
                              type="button"
                              onClick={() => handleCalendarDayClick(iso)}
                              aria-label={`${day} de ${MONTHS_PT[calendarMonth]} de ${calendarYear}`}
                              aria-pressed={isStart || isEnd || isInRange}
                              className={`h-8 rounded-md text-xs tabular-nums flex items-center justify-center transition-colors cursor-pointer ${dayClass}`}
                            >
                              {day}
                            </button>
                          );
                        })}
                      </>
                    );
                  })()}
                </div>

                {/* Calendar Footer */}
                <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-600 tabular-nums">
                    {parsedStartIso
                      ? daySpanCount > 1 && parsedEndIso
                        ? `${formatDateRangePT(parsedStartIso, parsedEndIso)} · ${daySpanCount} dias`
                        : `${formatDatePT(parsedStartIso)} · 1 dia`
                      : 'Selecione um dia'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsCalendarOpen(false)}
                    className="px-2.5 py-1 text-xs font-medium text-[#0F172A] bg-white border border-[#E2E8F0] rounded-md hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    Fechar calendário
                  </button>
                </div>
              </div>
            )}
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
            <div className="space-y-4">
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
                    Pode deixar vazio se ainda não souber o valor.
                  </p>
                </div>

                <div>
                  <span className="block text-xs font-medium text-slate-700 mb-1.5">
                    Estado de pagamento
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setStatus('Pago');
                        if (!paidDateInput.trim()) {
                          setPaidDateInput(formatDatePT(todayISO));
                        }
                      }}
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
                      onClick={() => {
                        setStatus('Pendente');
                        setIsPaidCalOpen(false);
                      }}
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

              {status === 'Pago' && (
                <div className="space-y-2.5">
                  <div>
                    <label
                      htmlFor="event-paid-date"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Dia em que foi pago
                    </label>
                    <div className="relative">
                      <input
                        id="event-paid-date"
                        type="text"
                        inputMode="numeric"
                        value={paidDateInput}
                        onChange={(e) => setPaidDateInput(e.target.value)}
                        onBlur={handlePaidDateBlur}
                        placeholder="dd/mm/aaaa"
                        className={`w-full pl-3 py-2 text-sm text-[#0F172A] bg-white border border-[#E2E8F0] rounded-lg tabular-nums placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F172A] ${
                          paidDateInput ? 'pr-16' : 'pr-10'
                        }`}
                      />
                      <div className="absolute inset-y-1 right-1 flex items-center gap-0.5">
                        {paidDateInput && (
                          <button
                            type="button"
                            onClick={() => setPaidDateInput('')}
                            aria-label="Limpar dia de pagamento"
                            title="Limpar dia de pagamento"
                            className="w-7 h-7 flex items-center justify-center rounded-md text-slate-400 hover:text-[#0F172A] hover:bg-slate-100 transition-colors cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={togglePaidCalendar}
                          aria-expanded={isPaidCalOpen}
                          aria-label="Abrir calendário para dia de pagamento"
                          title="Selecionar dia em que foi pago"
                          className={`w-8 h-7 flex items-center justify-center rounded-md transition-colors cursor-pointer ${
                            isPaidCalOpen
                              ? 'bg-[#0F172A] text-white'
                              : 'text-slate-400 hover:text-[#0F172A] hover:bg-slate-100'
                          }`}
                        >
                          <Calendar className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {isPaidCalOpen && (
                    <div
                      aria-label="Calendário de dia de pagamento"
                      className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E2E8F0]">
                        <button
                          type="button"
                          onClick={() => {
                            setPaidDateInput(formatDatePT(todayISO));
                            setIsPaidCalOpen(false);
                          }}
                          className="px-2 py-1 text-xs font-medium text-slate-600 hover:text-[#0F172A] hover:bg-white rounded-md transition-colors cursor-pointer"
                        >
                          Hoje
                        </button>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              if (paidCalMonth === 0) {
                                setPaidCalYear((y) => y - 1);
                                setPaidCalMonth(11);
                              } else {
                                setPaidCalMonth((m) => m - 1);
                              }
                            }}
                            aria-label="Mês anterior"
                            className="p-1 rounded-md border border-[#E2E8F0] bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                          </button>
                          <span className="min-w-[110px] text-center text-xs font-semibold text-[#0F172A] tabular-nums">
                            {MONTHS_PT[paidCalMonth]} {paidCalYear}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              if (paidCalMonth === 11) {
                                setPaidCalYear((y) => y + 1);
                                setPaidCalMonth(0);
                              } else {
                                setPaidCalMonth((m) => m + 1);
                              }
                            }}
                            aria-label="Próximo mês"
                            className="p-1 rounded-md border border-[#E2E8F0] bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-7 gap-1">
                        {WEEKDAYS_SHORT_PT.map((dayLabel) => (
                          <div
                            key={dayLabel}
                            className="text-center text-[11px] font-medium text-slate-500 py-0.5"
                          >
                            {dayLabel}
                          </div>
                        ))}
                      </div>

                      <div className="grid grid-cols-7 gap-1">
                        {Array.from({
                          length: getFirstWeekdayMondayOffset(paidCalYear, paidCalMonth),
                        }).map((_, emptyIdx) => (
                          <div key={`paid-empty-${emptyIdx}`} className="h-8" />
                        ))}

                        {Array.from({
                          length: getDaysInMonth(paidCalYear, paidCalMonth),
                        }).map((_, dayIdx) => {
                          const day = dayIdx + 1;
                          const iso = toISODate(paidCalYear, paidCalMonth, day);
                          const isSelected = parsedPaidIso === iso;
                          const isToday = iso === todayISO;
                          return (
                            <button
                              key={iso}
                              type="button"
                              onClick={() => {
                                setPaidDateInput(formatDatePT(iso));
                                setIsPaidCalOpen(false);
                              }}
                              aria-label={`${day} de ${MONTHS_PT[paidCalMonth]} de ${paidCalYear}`}
                              className={`h-8 rounded-md text-xs tabular-nums flex items-center justify-center transition-colors cursor-pointer ${
                                isSelected
                                  ? 'bg-[#059669] text-white border border-[#059669] font-semibold'
                                  : isToday
                                    ? 'bg-white text-[#0F172A] border border-[#0F172A] font-semibold hover:bg-slate-100'
                                    : 'bg-white text-slate-700 border border-transparent hover:border-[#E2E8F0] hover:bg-slate-100'
                              }`}
                            >
                              {day}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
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
