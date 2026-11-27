import { useEffect, useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Grid3X3,
  Maximize2,
  Plus,
} from 'lucide-react';
import type {
  CalendarEvent,
  EventType,
  PaymentStatus,
  StatusFilter,
  TypeFilter,
} from '../types/calendar';
import { EVENT_TYPE_LIST, EVENT_TYPE_THEME } from '../utils/eventTypeTheme';
import {
  MONTHS_PT,
  WEEKDAYS_SHORT_PT,
  expandEventDates,
  formatCurrencyEUR,
  formatDateRangePT,
  getDaysInMonth,
  getFirstWeekdayMondayOffset,
  getTodayISO,
  toISODate,
} from '../utils/formatters';

interface AnnualCalendarProps {
  year: number;
  events: CalendarEvent[];
  selectedDate: string | null;
  onSelectDate: (isoDate: string) => void;
  onAddEventOnDate: (isoDate: string) => void;
  onChangeYear?: (year: number) => void;
}

function getDayCellStyle(dayEvents: CalendarEvent[]): string {
  if (dayEvents.length === 0) {
    return 'text-slate-700 hover:bg-slate-100 border border-transparent';
  }
  const billable = dayEvents.filter((e) => e.type !== 'Reunião');
  if (billable.length === 0) {
    return 'bg-fuchsia-50 text-[#86198F] border border-fuchsia-200 hover:bg-fuchsia-100 font-semibold';
  }
  const hasPaid = billable.some((e) => e.status === 'Pago');
  const hasPending = billable.some((e) => e.status === 'Pendente');
  if (hasPaid && !hasPending) {
    return 'bg-emerald-50 text-[#065F46] border border-emerald-200 hover:bg-emerald-100 font-semibold';
  }
  if (hasPending && !hasPaid) {
    return 'bg-[#FEF9E7] text-[#78350F] border border-[#f2bf3f] hover:bg-[#FEF3C7] font-semibold';
  }
  return 'bg-slate-100 text-[#0F172A] border border-slate-300 hover:bg-slate-200 font-semibold';
}

export function AnnualCalendar({
  year,
  events,
  selectedDate,
  onSelectDate,
  onAddEventOnDate,
  onChangeYear,
}: AnnualCalendarProps) {
  const [calendarMode, setCalendarMode] = useState<'annual' | 'monthly'>('annual');
  const [focusedMonth, setFocusedMonth] = useState<number>(() => new Date().getMonth());
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('Todos');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('Todos');

  useEffect(() => {
    const now = new Date();
    if (year === now.getFullYear()) {
      setFocusedMonth(now.getMonth());
    }
  }, [year]);

  const todayISO = getTodayISO();

  const hasActiveFilter = typeFilter !== 'Todos' || statusFilter !== 'Todos';

  const toggleTypeFilter = (type: EventType) => {
    if (typeFilter === type) {
      setTypeFilter('Todos');
      return;
    }
    setTypeFilter(type);
    if (type === 'Reunião') {
      setStatusFilter('Todos');
    }
  };

  const toggleStatusFilter = (status: PaymentStatus) => {
    if (statusFilter === status) {
      setStatusFilter('Todos');
      return;
    }
    setStatusFilter(status);
    if (typeFilter === 'Reunião') {
      setTypeFilter('Todos');
    }
  };

  const resetFilters = () => {
    setTypeFilter('Todos');
    setStatusFilter('Todos');
  };

  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      if (typeFilter !== 'Todos' && ev.type !== typeFilter) return false;
      if (statusFilter !== 'Todos') {
        if (ev.type === 'Reunião') return false;
        if (ev.status !== statusFilter) return false;
      }
      return true;
    });
  }, [events, typeFilter, statusFilter]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    const yearPrefix = `${year}-`;
    for (const ev of filteredEvents) {
      for (const iso of expandEventDates(ev.date, ev.endDate)) {
        if (!iso.startsWith(yearPrefix)) continue;
        const existing = map.get(iso);
        if (existing) {
          existing.push(ev);
        } else {
          map.set(iso, [ev]);
        }
      }
    }
    return map;
  }, [filteredEvents, year]);

  const monthTotals = useMemo(() => {
    const totals = Array.from({ length: 12 }, () => ({
      total: 0,
      paid: 0,
      pending: 0,
      count: 0,
    }));
    const yearPrefix = `${year}-`;
    for (const ev of filteredEvents) {
      if (!ev.date.startsWith(yearPrefix)) continue;
      const parts = ev.date.split('-');
      const mIdx = Number(parts[1]) - 1;
      if (mIdx >= 0 && mIdx < 12) {
        totals[mIdx].count += 1;
        if (ev.type !== 'Reunião') {
          totals[mIdx].total += ev.amount;
          if (ev.status === 'Pago') {
            totals[mIdx].paid += ev.amount;
          } else {
            totals[mIdx].pending += ev.amount;
          }
        }
      }
    }
    return totals;
  }, [filteredEvents, year]);

  const openMonthDetail = (monthIndex: number) => {
    setFocusedMonth(monthIndex);
    setCalendarMode('monthly');
  };

  const handlePrevMonth = () => {
    if (focusedMonth === 0) {
      if (onChangeYear) {
        onChangeYear(year - 1);
      }
      setFocusedMonth(11);
    } else {
      setFocusedMonth((prev) => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (focusedMonth === 11) {
      if (onChangeYear) {
        onChangeYear(year + 1);
      }
      setFocusedMonth(0);
    } else {
      setFocusedMonth((prev) => prev + 1);
    }
  };

  const mobileMonthStats = monthTotals[focusedMonth];
  const mobileDaysInMonth = getDaysInMonth(year, focusedMonth);
  const mobileOffset = getFirstWeekdayMondayOffset(year, focusedMonth);

  return (
    <section aria-label="Calendário anual interativo" className="space-y-5">
      {/* Mobile-only: Monthly Calendar View (first on mobile) */}
      <div className="md:hidden bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-4">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Mês anterior"
              className="p-2 rounded-lg border border-[#E2E8F0] text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0 px-1">
              <h2 className="text-base font-semibold text-[#0F172A] truncate">
                {MONTHS_PT[focusedMonth]} {year}
              </h2>
              <p className="text-xs text-slate-500 tabular-nums">
                {mobileMonthStats.count === 0
                  ? 'Sem eventos registados'
                  : mobileMonthStats.count === 1
                    ? '1 evento'
                    : `${mobileMonthStats.count} eventos`}
              </p>
            </div>
            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Próximo mês"
              className="p-2 rounded-lg border border-[#E2E8F0] text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer shrink-0"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <span className="text-sm font-semibold text-[#0F172A] tabular-nums shrink-0">
            {formatCurrencyEUR(mobileMonthStats.total)}
          </span>
        </div>

        <div className="grid grid-cols-7 gap-1">
          {WEEKDAYS_SHORT_PT.map((dayLabel) => (
            <div
              key={dayLabel}
              className="text-center text-[11px] font-medium text-slate-400 py-1"
            >
              {dayLabel}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: mobileOffset }).map((_, emptyIdx) => (
            <div key={`mob-empty-${emptyIdx}`} className="h-11" />
          ))}

          {Array.from({ length: mobileDaysInMonth }).map((_, dayIdx) => {
            const day = dayIdx + 1;
            const iso = toISODate(year, focusedMonth, day);
            const dayEvents = eventsByDate.get(iso) ?? [];
            const hasEvents = dayEvents.length > 0;
            const uniqueTypes = Array.from(new Set(dayEvents.map((e) => e.type)));
            const isToday = iso === todayISO;
            const isSelected = iso === selectedDate;

            let cellStyle = getDayCellStyle(dayEvents);

            if (isSelected) {
              cellStyle += ' ring-2 ring-[#0F172A] ring-offset-1';
            } else if (isToday) {
              cellStyle += ' ring-1 ring-[#0F172A]';
            }

            return (
              <button
                key={iso}
                type="button"
                onClick={() => onSelectDate(iso)}
                aria-label={`${day} de ${MONTHS_PT[focusedMonth]} de ${year}`}
                className={`w-full h-11 rounded-lg text-sm tabular-nums flex flex-col items-center justify-center transition-colors cursor-pointer ${cellStyle}`}
              >
                <span className="leading-none">{day}</span>
                {hasEvents && (
                  <span className="flex items-center gap-0.5 mt-1" aria-hidden="true">
                    {uniqueTypes.map((type) => (
                      <span
                        key={type}
                        className={`w-1.5 h-1.5 rounded-full ${EVENT_TYPE_THEME[type].dotClass}`}
                      />
                    ))}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Mobile Interactive Legend (also acts as filter) */}
        <div className="pt-3 border-t border-slate-100 space-y-2 text-xs text-slate-600">
          <div className="flex flex-wrap items-center gap-1.5">
            {EVENT_TYPE_LIST.map((type) => {
              const active = typeFilter === type;
              const dimmed = typeFilter !== 'Todos' && !active;
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => toggleTypeFilter(type)}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md border text-xs transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? `${EVENT_TYPE_THEME[type].activeButtonClass} font-semibold`
                      : `bg-white border-transparent text-slate-600 hover:bg-slate-100 ${
                          dimmed ? 'opacity-55' : ''
                        }`
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${EVENT_TYPE_THEME[type].dotClass}`}
                    aria-hidden="true"
                  />
                  <span>{type}</span>
                </button>
              );
            })}
          </div>
          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => toggleStatusFilter('Pago')}
                aria-pressed={statusFilter === 'Pago'}
                className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === 'Pago'
                    ? 'bg-emerald-50 text-[#065F46] border-[#059669] font-semibold'
                    : `bg-white border-transparent text-slate-600 hover:bg-slate-100 ${
                        statusFilter !== 'Todos' ? 'opacity-55' : ''
                      }`
                }`}
              >
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-100 border border-emerald-300" aria-hidden="true" />
                <span>Pago</span>
              </button>
              <button
                type="button"
                onClick={() => toggleStatusFilter('Pendente')}
                aria-pressed={statusFilter === 'Pendente'}
                className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === 'Pendente'
                    ? 'bg-[#FEF9E7] text-[#78350F] border-[#f2bf3f] font-semibold'
                    : `bg-white border-transparent text-slate-600 hover:bg-slate-100 ${
                        statusFilter !== 'Todos' ? 'opacity-55' : ''
                      }`
                }`}
              >
                <span className="w-2.5 h-2.5 rounded-xs bg-[#FEF9E7] border border-[#f2bf3f]" aria-hidden="true" />
                <span>Pendente</span>
              </button>
            </div>
            {hasActiveFilter ? (
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-medium text-[#0F172A] underline underline-offset-2 cursor-pointer shrink-0"
              >
                Limpar
              </button>
            ) : (
              <span className="text-slate-400">Toque para filtrar</span>
            )}
          </div>
        </div>
      </div>

      {/* Desktop / Tablet: Interactive Legend Filter + Mode Switch + 12-Month or Detailed Monthly View */}
      <div className="hidden md:block space-y-5">
        <div className="flex flex-row items-center justify-between gap-3 bg-white border border-[#E2E8F0] rounded-xl px-4 py-3">
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
            <span className="font-medium text-[#0F172A] mr-0.5">Tipos:</span>
            {EVENT_TYPE_LIST.map((type) => {
              const active = typeFilter === type;
              const dimmed = typeFilter !== 'Todos' && !active;
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => toggleTypeFilter(type)}
                  aria-pressed={active}
                  title={active ? `Remover filtro ${type}` : `Filtrar por ${type}`}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? `${EVENT_TYPE_THEME[type].activeButtonClass} font-semibold`
                      : `bg-white border-transparent text-slate-600 hover:bg-slate-100 hover:text-[#0F172A] ${
                          dimmed ? 'opacity-55' : ''
                        }`
                  }`}
                >
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${EVENT_TYPE_THEME[type].dotClass}`}
                    aria-hidden="true"
                  />
                  <span>{type}</span>
                </button>
              );
            })}

            <span className="text-slate-300 mx-1" aria-hidden="true">|</span>

            <span className="font-medium text-[#0F172A] mr-0.5">Estado:</span>
            <button
              type="button"
              onClick={() => toggleStatusFilter('Pago')}
              aria-pressed={statusFilter === 'Pago'}
              title={statusFilter === 'Pago' ? 'Remover filtro Pago' : 'Filtrar por Pago'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                statusFilter === 'Pago'
                  ? 'bg-emerald-50 text-[#065F46] border-[#059669] font-semibold'
                  : `bg-white border-transparent text-slate-600 hover:bg-slate-100 hover:text-[#0F172A] ${
                      statusFilter !== 'Todos' ? 'opacity-55' : ''
                    }`
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-100 border border-emerald-300" aria-hidden="true" />
              <span>Pago</span>
            </button>
            <button
              type="button"
              onClick={() => toggleStatusFilter('Pendente')}
              aria-pressed={statusFilter === 'Pendente'}
              title={statusFilter === 'Pendente' ? 'Remover filtro Pendente' : 'Filtrar por Pendente'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                statusFilter === 'Pendente'
                  ? 'bg-[#FEF9E7] text-[#78350F] border-[#f2bf3f] font-semibold'
                  : `bg-white border-transparent text-slate-600 hover:bg-slate-100 hover:text-[#0F172A] ${
                      statusFilter !== 'Todos' ? 'opacity-55' : ''
                    }`
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-xs bg-[#FEF9E7] border border-[#f2bf3f]" aria-hidden="true" />
              <span>Pendente</span>
            </button>

            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetFilters}
                className="ml-1.5 text-xs font-medium text-[#0F172A] underline underline-offset-2 hover:text-slate-600 whitespace-nowrap cursor-pointer"
              >
                Limpar
              </button>
            )}
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
            <button
              type="button"
              onClick={() => setCalendarMode('annual')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                calendarMode === 'annual'
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-slate-600 hover:text-[#0F172A]'
              }`}
            >
              <Grid3X3 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Vista Anual (12 meses)</span>
            </button>
            <button
              type="button"
              onClick={() => setCalendarMode('monthly')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                calendarMode === 'monthly'
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-slate-600 hover:text-[#0F172A]'
              }`}
            >
              <CalendarIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Vista Mensal</span>
            </button>
          </div>
        </div>

        {calendarMode === 'annual' ? (
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {MONTHS_PT.map((monthName, monthIndex) => {
              const daysInMonth = getDaysInMonth(year, monthIndex);
              const offset = getFirstWeekdayMondayOffset(year, monthIndex);
              const stats = monthTotals[monthIndex];

              return (
                <div
                  key={monthName}
                  className="bg-white border border-[#E2E8F0] rounded-xl p-4 flex flex-col justify-between"
                >
                  <div>
                    {/* Month Header */}
                    <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-100">
                      <button
                        type="button"
                        onClick={() => openMonthDetail(monthIndex)}
                        className="group inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F172A] hover:text-slate-700 transition-colors cursor-pointer"
                        title={`Abrir vista mensal detalhada de ${monthName}`}
                      >
                        <span>{monthName}</span>
                        <Maximize2
                          className="w-3 h-3 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity"
                          aria-hidden="true"
                        />
                      </button>
                      <span
                        className={`text-xs font-medium tabular-nums ${
                          stats.total !== 0 ? 'text-[#0F172A]' : 'text-slate-400'
                        }`}
                      >
                        {formatCurrencyEUR(stats.total)}
                      </span>
                    </div>

                    {/* Weekday Headers */}
                    <div className="grid grid-cols-7 gap-1 mb-1">
                      {WEEKDAYS_SHORT_PT.map((dayLabel) => (
                        <div
                          key={dayLabel}
                          className="text-center text-[11px] font-medium text-slate-400 py-1"
                        >
                          {dayLabel}
                        </div>
                      ))}
                    </div>

                    {/* Days Grid */}
                    <div className="grid grid-cols-7 gap-1">
                      {Array.from({ length: offset }).map((_, emptyIdx) => (
                        <div key={`empty-${emptyIdx}`} className="h-8" />
                      ))}

                      {Array.from({ length: daysInMonth }).map((_, dayIdx) => {
                        const day = dayIdx + 1;
                        const iso = toISODate(year, monthIndex, day);
                        const dayEvents = eventsByDate.get(iso) ?? [];
                        const hasEvents = dayEvents.length > 0;
                        const uniqueTypes = Array.from(new Set(dayEvents.map((e) => e.type)));
                        const isToday = iso === todayISO;
                        const isSelected = iso === selectedDate;
                        const isHovered = hoveredDay === iso;

                        let cellStyle = getDayCellStyle(dayEvents);

                        if (isSelected) {
                          cellStyle += ' ring-2 ring-[#0F172A] ring-offset-1';
                        } else if (isToday) {
                          cellStyle += ' ring-1 ring-[#0F172A]';
                        }

                        const dayTotal = dayEvents
                          .filter((e) => e.type !== 'Reunião')
                          .reduce((sum, e) => sum + e.amount, 0);

                        return (
                          <div key={iso} className="relative">
                            <button
                              type="button"
                              onClick={() => onSelectDate(iso)}
                              onMouseEnter={() => hasEvents && setHoveredDay(iso)}
                              onMouseLeave={() => hoveredDay === iso && setHoveredDay(null)}
                              onFocus={() => hasEvents && setHoveredDay(iso)}
                              onBlur={() => hoveredDay === iso && setHoveredDay(null)}
                              aria-label={
                                hasEvents
                                  ? `${day} de ${monthName} de ${year}: ${dayEvents.length} evento(s)`
                                  : `${day} de ${monthName} de ${year}`
                              }
                              className={`w-full h-8 rounded-md text-xs tabular-nums flex flex-col items-center justify-center transition-colors cursor-pointer ${cellStyle}`}
                            >
                              <span className="leading-none">{day}</span>
                              {hasEvents && (
                                <span className="flex items-center gap-0.5 mt-0.5" aria-hidden="true">
                                  {uniqueTypes.map((type) => (
                                    <span
                                      key={type}
                                      className={`w-1.5 h-1.5 rounded-full ${EVENT_TYPE_THEME[type].dotClass}`}
                                    />
                                  ))}
                                </span>
                              )}
                            </button>

                            {/* Hover / Focus Tooltip */}
                            {hasEvents && isHovered && (
                              <div
                                role="tooltip"
                                className="absolute z-30 left-1/2 -translate-x-1/2 bottom-full mb-2 w-64 bg-[#0F172A] text-white rounded-lg p-3 pointer-events-none"
                              >
                                <div className="flex items-center justify-between text-[11px] text-slate-300 pb-1.5 mb-1.5 border-b border-slate-700">
                                  <span>{day} {monthName}</span>
                                  {dayTotal !== 0 && (
                                    <span className="tabular-nums font-medium text-white">
                                      {formatCurrencyEUR(dayTotal)}
                                    </span>
                                  )}
                                </div>
                                <ul className="space-y-1.5">
                                  {dayEvents.slice(0, 3).map((ev) => (
                                    <li key={ev.id} className="text-xs flex items-start justify-between gap-2">
                                      <span className="flex items-start gap-1.5 min-w-0">
                                        <span
                                          className={`w-2 h-2 rounded-full shrink-0 mt-1 ${EVENT_TYPE_THEME[ev.type].dotClass}`}
                                          aria-hidden="true"
                                        />
                                        <span className="min-w-0">
                                          <span className="block truncate">{ev.title}</span>
                                          {ev.endDate && ev.endDate > ev.date && (
                                            <span className="block text-[10px] text-slate-400 tabular-nums">
                                              {formatDateRangePT(ev.date, ev.endDate)}
                                            </span>
                                          )}
                                        </span>
                                      </span>
                                      {ev.type === 'Reunião' ? (
                                        <span className="shrink-0 text-[11px] text-slate-300">
                                          Reunião
                                        </span>
                                      ) : (
                                        <span
                                          className={`shrink-0 tabular-nums font-medium ${
                                            ev.status === 'Pago' ? 'text-emerald-400' : 'text-[#f2bf3f]'
                                          }`}
                                        >
                                          {formatCurrencyEUR(ev.amount)}
                                        </span>
                                      )}
                                    </li>
                                  ))}
                                  {dayEvents.length > 3 && (
                                    <li className="text-[11px] text-slate-400">
                                      + {dayEvents.length - 3} evento(s)
                                    </li>
                                  )}
                                </ul>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Month Footer Summary */}
                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                    <span>
                      {stats.count === 0
                        ? 'Sem eventos'
                        : stats.count === 1
                          ? '1 evento'
                          : `${stats.count} eventos`}
                    </span>
                    {stats.count > 0 && (
                      <span className="flex items-center gap-2">
                        {stats.paid > 0 && (
                          <span className="text-[#047857] font-medium">
                            {formatCurrencyEUR(stats.paid)}
                          </span>
                        )}
                        {stats.pending > 0 && (
                          <span className="text-[#92400E] font-medium">
                            {formatCurrencyEUR(stats.pending)} pend.
                          </span>
                        )}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Detailed Monthly View */
          <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
            {/* Month Navigation Header */}
            <div className="flex flex-row items-center justify-between gap-3 px-5 py-4 border-b border-[#E2E8F0]">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  aria-label="Mês anterior"
                  className="p-2 rounded-lg border border-[#E2E8F0] text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <select
                  aria-label="Selecionar mês"
                  value={focusedMonth}
                  onChange={(e) => setFocusedMonth(Number(e.target.value))}
                  className="px-3 py-1.5 text-sm font-semibold text-[#0F172A] bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 cursor-pointer"
                >
                  {MONTHS_PT.map((name, idx) => (
                    <option key={name} value={idx}>
                      {name} {year}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  aria-label="Próximo mês"
                  className="p-2 rounded-lg border border-[#E2E8F0] text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums">
                <span className="text-slate-600">
                  Recebido:{' '}
                  <strong className="text-[#047857] font-semibold">
                    {formatCurrencyEUR(monthTotals[focusedMonth].paid)}
                  </strong>
                </span>
                <span className="text-slate-600">
                  Pendente:{' '}
                  <strong className="text-[#92400E] font-semibold">
                    {formatCurrencyEUR(monthTotals[focusedMonth].pending)}
                  </strong>
                </span>
                <span className="text-slate-600">
                  Total do mês:{' '}
                  <strong className="text-[#0F172A] font-semibold">
                    {formatCurrencyEUR(monthTotals[focusedMonth].total)}
                  </strong>
                </span>
              </div>
            </div>

            {/* Weekday Strip */}
            <div className="grid grid-cols-7 border-b border-[#E2E8F0] bg-slate-50">
              {WEEKDAYS_SHORT_PT.map((dayName) => (
                <div
                  key={dayName}
                  className="py-2.5 text-center text-xs font-semibold text-slate-600"
                >
                  {dayName}
                </div>
              ))}
            </div>

            {/* Detailed Month Grid */}
            <div className="grid grid-cols-7 divide-x divide-y divide-slate-100">
              {(() => {
                const daysInMonth = getDaysInMonth(year, focusedMonth);
                const offset = getFirstWeekdayMondayOffset(year, focusedMonth);
                const totalCells = Math.ceil((offset + daysInMonth) / 7) * 7;

                return Array.from({ length: totalCells }).map((_, cellIdx) => {
                  const day = cellIdx - offset + 1;
                  if (day < 1 || day > daysInMonth) {
                    return <div key={`m-empty-${cellIdx}`} className="min-h-28 bg-slate-50/50" />;
                  }

                  const iso = toISODate(year, focusedMonth, day);
                  const dayEvents = eventsByDate.get(iso) ?? [];
                  const isToday = iso === todayISO;
                  const isSelected = iso === selectedDate;

                  return (
                    <div
                      key={iso}
                      onClick={() => onSelectDate(iso)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectDate(iso);
                        }
                      }}
                      className={`min-h-28 p-2 flex flex-col justify-between transition-colors cursor-pointer text-left hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0F172A] ${
                        isSelected ? 'bg-slate-50 ring-2 ring-inset ring-[#0F172A]' : 'bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`inline-flex items-center justify-center w-6 h-6 rounded-md text-xs tabular-nums font-medium ${
                            isToday
                              ? 'bg-[#0F172A] text-white'
                              : 'text-slate-700'
                          }`}
                        >
                          {day}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onAddEventOnDate(iso);
                          }}
                          aria-label={`Adicionar evento no dia ${day} de ${MONTHS_PT[focusedMonth]}`}
                          className="p-1 rounded text-slate-400 hover:text-[#0F172A] hover:bg-slate-200/70 transition-colors cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="mt-1.5 space-y-1">
                        {dayEvents.slice(0, 2).map((ev) => {
                          const theme = EVENT_TYPE_THEME[ev.type];
                          return (
                            <div
                              key={ev.id}
                              className={`px-1.5 py-1 rounded text-[11px] leading-tight border flex items-center justify-between gap-1.5 ${theme.bgClass} ${theme.textClass} ${theme.borderClass}`}
                            >
                              <span className="flex items-center gap-1 min-w-0">
                                <span
                                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${theme.dotClass}`}
                                  aria-hidden="true"
                                />
                                <span className="font-medium truncate">{ev.title}</span>
                              </span>
                              {ev.type !== 'Reunião' && (
                                <span
                                  title={ev.status}
                                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                    ev.status === 'Pago' ? 'bg-[#059669]' : 'bg-[#f2bf3f]'
                                  }`}
                                  aria-hidden="true"
                                />
                              )}
                            </div>
                          );
                        })}
                        {dayEvents.length > 2 && (
                          <p className="text-[11px] text-slate-500 pl-1 tabular-nums">
                            + {dayEvents.length - 2} mais
                          </p>
                        )}
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
