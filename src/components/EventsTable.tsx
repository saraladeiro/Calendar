import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  FileJson,
  FileSpreadsheet,
  Plus,
  Search,
  Trash2,
  Trophy,
  Users,
  Waves,
  X,
} from 'lucide-react';
import type { CalendarEvent, EventType, StatusFilter, TypeFilter } from '../types/calendar';
import { EVENT_TYPE_THEME } from '../utils/eventTypeTheme';
import {
  MONTHS_PT,
  expandEventDates,
  exportEventsToCSV,
  exportEventsToJSON,
  formatCurrencyEUR,
  formatDatePT,
  formatDateRangePT,
  getEventDayCount,
  getTodayISO,
  parseDatePTInput,
} from '../utils/formatters';

interface EventsTableProps {
  year: number;
  events: CalendarEvent[];
  allEventsCount: number;
  onToggleStatus: (id: string) => void;
  onUpdatePaidDate: (id: string, paidDate: string) => void;
  onEdit: (event: CalendarEvent) => void;
  onDelete: (id: string) => void;
  onAddNew: () => void;
}

function EventTypeBadge({ type }: { type: EventType }) {
  const theme = EVENT_TYPE_THEME[type];
  const Icon =
    type === 'Jogo' ? Trophy : type === 'Torneio' ? Waves : Users;

  return (
    <span className={`inline-flex items-center gap-1.5 font-medium ${theme.textClass}`}>
      <span className={`w-2 h-2 rounded-full shrink-0 ${theme.dotClass}`} aria-hidden="true" />
      <Icon className={`w-3.5 h-3.5 shrink-0 ${theme.iconClass}`} aria-hidden="true" />
      <span>{type}</span>
    </span>
  );
}

export function EventsTable({
  year,
  events,
  allEventsCount,
  onToggleStatus,
  onUpdatePaidDate,
  onEdit,
  onDelete,
  onAddNew,
}: EventsTableProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [monthFilter, setMonthFilter] = useState<string>('Todos');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('Todos');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('Todos');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editingPaidId, setEditingPaidId] = useState<string | null>(null);
  const [paidDateDraft, setPaidDateDraft] = useState('');
  const [paidDateError, setPaidDateError] = useState(false);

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

  const filteredEvents = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return [...events]
      .filter((ev) => {
        if (monthFilter !== 'Todos') {
          const monthPrefix = `${year}-${monthFilter}-`;
          const matchesMonth = expandEventDates(ev.date, ev.endDate).some((d) =>
            d.startsWith(monthPrefix)
          );
          if (!matchesMonth) return false;
        }
        if (typeFilter !== 'Todos' && ev.type !== typeFilter) return false;
        if (statusFilter !== 'Todos') {
          if (ev.type === 'Reunião') return false;
          if (ev.status !== statusFilter) return false;
        }
        if (query) {
          const inTitle = ev.title.toLowerCase().includes(query);
          const inNotes = ev.notes.toLowerCase().includes(query);
          if (!inTitle && !inNotes) return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [events, year, searchQuery, monthFilter, typeFilter, statusFilter]);

  const filteredTotals = useMemo(() => {
    let total = 0;
    let paid = 0;
    let pending = 0;
    for (const ev of filteredEvents) {
      if (ev.type === 'Reunião') continue;
      total += ev.amount;
      if (ev.status === 'Pago') paid += ev.amount;
      else pending += ev.amount;
    }
    return { total, paid, pending };
  }, [filteredEvents]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    monthFilter !== 'Todos' ||
    typeFilter !== 'Todos' ||
    statusFilter !== 'Todos';

  const resetFilters = () => {
    setSearchQuery('');
    setMonthFilter('Todos');
    setTypeFilter('Todos');
    setStatusFilter('Todos');
  };

  return (
    <section aria-label="Histórico e filtros de eventos" className="space-y-4">
      {/* Filter & Export Toolbar */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Search + Dropdowns */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 flex-1">
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Pesquisar evento ou notas..."
                aria-label="Pesquisar evento ou notas"
                className="w-full pl-9 pr-3 py-2 text-sm text-[#0F172A] bg-white border border-[#E2E8F0] rounded-lg placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F172A]"
              />
            </div>

            <select
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              aria-label="Filtrar por mês"
              className="w-full px-3 py-2 text-sm text-[#0F172A] bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F172A] cursor-pointer"
            >
              <option value="Todos">Todos os meses</option>
              {MONTHS_PT.map((m, idx) => (
                <option key={m} value={String(idx + 1).padStart(2, '0')}>
                  {m}
                </option>
              ))}
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as TypeFilter)}
              aria-label="Filtrar por tipo de evento"
              className="w-full px-3 py-2 text-sm text-[#0F172A] bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F172A] cursor-pointer"
            >
              <option value="Todos">Todos os tipos</option>
              <option value="Jogo">Jogo</option>
              <option value="Reunião">Reunião</option>
              <option value="Torneio">Torneio</option>
            </select>
          </div>

          {/* Export Actions */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                exportEventsToCSV(filteredEvents, `calendario-${year}.csv`)
              }
              disabled={filteredEvents.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-[#E2E8F0] rounded-lg hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Exportar CSV</span>
            </button>
            <button
              type="button"
              onClick={() =>
                exportEventsToJSON(filteredEvents, `calendario-${year}.json`)
              }
              disabled={filteredEvents.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-[#E2E8F0] rounded-lg hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileJson className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Exportar JSON</span>
            </button>
          </div>
        </div>

        {/* Status Segmented Control + Quick Summary */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            {(['Todos', 'Pago', 'Pendente'] as StatusFilter[]).map((statusOption) => {
              const label =
                statusOption === 'Todos'
                  ? 'Todos'
                  : statusOption === 'Pago'
                    ? 'Pagos'
                    : 'Pendentes';
              const active = statusFilter === statusOption;
              return (
                <button
                  key={statusOption}
                  type="button"
                  onClick={() => setStatusFilter(statusOption)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white text-[#0F172A] shadow-xs'
                      : 'text-slate-600 hover:text-[#0F172A]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 tabular-nums">
            <span>
              {filteredEvents.length === 1
                ? '1 evento apresentado'
                : `${filteredEvents.length} eventos apresentados`}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Total:{' '}
              <strong className="font-semibold text-[#0F172A]">
                {formatCurrencyEUR(filteredTotals.total)}
              </strong>
            </span>
            {hasActiveFilters && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-[#0F172A] underline underline-offset-2 hover:text-slate-600 cursor-pointer"
                >
                  Limpar filtros
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Empty States */}
      {filteredEvents.length === 0 ? (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-10 text-center">
          <p className="text-base font-semibold text-[#0F172A]">
            {allEventsCount === 0
              ? `Sem eventos registados em ${year}`
              : 'Nenhum evento corresponde aos filtros selecionados'}
          </p>
          <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
            {allEventsCount === 0
              ? 'Registe o seu primeiro jogo, reunião ou torneio para começar a acompanhar o calendário e os rendimentos em euros.'
              : 'Experimente ajustar o mês, o tipo de evento ou o estado de pagamento.'}
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 py-2 text-sm font-medium text-[#0F172A] bg-white border border-[#E2E8F0] rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Limpar filtros
              </button>
            ) : (
              <button
                type="button"
                onClick={onAddNew}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F172A] rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Registar Primeiro Evento</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 w-48">Data</th>
                  <th className="py-3 px-4">Evento</th>
                  <th className="py-3 px-4 w-36">Tipo</th>
                  <th className="py-3 px-4 w-36 text-right">Valor</th>
                  <th className="py-3 px-4 w-36">Estado</th>
                  <th className="py-3 px-4 w-36 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredEvents.map((ev) => {
                  const isMeeting = ev.type === 'Reunião';
                  const isPaid = ev.status === 'Pago';
                  const isConfirmingDelete = confirmDeleteId === ev.id;
                  const dayCount = getEventDayCount(ev.date, ev.endDate);

                  return (
                    <tr
                      key={ev.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-3 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                        <span>{formatDateRangePT(ev.date, ev.endDate)}</span>
                        {dayCount > 1 && (
                          <span className="block text-[11px] text-slate-400">
                            {dayCount} dias
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#0F172A]">{ev.title}</p>
                        {ev.notes && (
                          <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                            {ev.notes}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-xs">
                        <EventTypeBadge type={ev.type} />
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-semibold tabular-nums whitespace-nowrap ${
                          isMeeting
                            ? 'text-slate-400 font-normal'
                            : ev.amount < 0
                              ? 'text-red-700'
                              : isPaid
                                ? 'text-[#047857]'
                                : 'text-[#0F172A]'
                        }`}
                      >
                        {isMeeting ? '—' : formatCurrencyEUR(ev.amount)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {isMeeting ? (
                          <span className="text-xs text-slate-400">—</span>
                        ) : (
                          <div className="space-y-1">
                            <button
                              type="button"
                              onClick={() => {
                                if (editingPaidId === ev.id) setEditingPaidId(null);
                                onToggleStatus(ev.id);
                              }}
                              title={
                                isPaid
                                  ? 'Clique para marcar como Pendente'
                                  : 'Clique para marcar como Pago'
                              }
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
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
                              <span>{ev.status}</span>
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
                                      className={`w-24 px-1.5 py-0.5 text-[11px] tabular-nums bg-white border rounded ${
                                        paidDateError ? 'border-red-500' : 'border-[#E2E8F0]'
                                      } focus:outline-none focus:ring-1 focus:ring-[#0F172A]`}
                                    />
                                    <button
                                      type="button"
                                      onClick={() => commitPaidDate(ev.id)}
                                      aria-label="Guardar dia de pagamento"
                                      className="p-0.5 text-[#047857] hover:bg-emerald-50 rounded cursor-pointer"
                                    >
                                      <Check className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingPaidId(null)}
                                      aria-label="Cancelar edição da data de pagamento"
                                      className="p-0.5 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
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
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {isConfirmingDelete ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                onDelete(ev.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2 py-1 text-xs font-medium text-white bg-red-600 rounded hover:bg-red-700 cursor-pointer"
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
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEdit(ev)}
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
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile List View */}
          <div className="md:hidden divide-y divide-slate-100">
            {filteredEvents.map((ev) => {
              const isMeeting = ev.type === 'Reunião';
              const isPaid = ev.status === 'Pago';
              const isConfirmingDelete = confirmDeleteId === ev.id;
              const dayCount = getEventDayCount(ev.date, ev.endDate);

              return (
                <div key={ev.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium text-sm text-[#0F172A]">{ev.title}</p>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-0.5 tabular-nums">
                        <span>
                          {formatDateRangePT(ev.date, ev.endDate)}
                          {dayCount > 1 ? ` (${dayCount} dias)` : ''}
                        </span>
                        <span aria-hidden="true">·</span>
                        <EventTypeBadge type={ev.type} />
                      </div>
                    </div>
                    {!isMeeting && (
                      <span
                        className={`text-sm font-semibold tabular-nums shrink-0 ${
                          ev.amount < 0
                            ? 'text-red-700'
                            : isPaid
                              ? 'text-[#047857]'
                              : 'text-[#0F172A]'
                        }`}
                      >
                        {formatCurrencyEUR(ev.amount)}
                      </span>
                    )}
                  </div>

                  {ev.notes && (
                    <p className="text-xs text-slate-600">{ev.notes}</p>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-1">
                    {isMeeting ? (
                      <span className="text-xs text-slate-400">Sem valor associado</span>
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
                              ? 'bg-emerald-50 text-[#065F46] border-emerald-200'
                              : 'bg-[#FEF9E7] text-[#78350F] border-[#f2bf3f]'
                          }`}
                        >
                          {isPaid ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#059669]" aria-hidden="true" />
                          ) : (
                            <Clock className="w-3.5 h-3.5 text-[#D99B16]" aria-hidden="true" />
                          )}
                          <span>{ev.status}</span>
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

                    {isConfirmingDelete ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onDelete(ev.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-2.5 py-1.5 text-xs font-medium text-white bg-red-600 rounded-md cursor-pointer"
                        >
                          Apagar
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1.5 text-xs font-medium text-slate-600 cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEdit(ev)}
                          aria-label={`Editar ${ev.title}`}
                          className="p-2 text-slate-500 hover:text-[#0F172A] rounded-md cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(ev.id)}
                          aria-label={`Apagar ${ev.title}`}
                          className="p-2 text-slate-500 hover:text-red-700 rounded-md cursor-pointer"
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

          {/* Summary Footer */}
          <div className="px-4 py-3 bg-slate-50 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 tabular-nums">
            <span>Resumo da seleção atual</span>
            <div className="flex flex-wrap items-center gap-4">
              <span>
                Recebido:{' '}
                <strong className="font-semibold text-[#047857]">
                  {formatCurrencyEUR(filteredTotals.paid)}
                </strong>
              </span>
              <span>
                Pendente:{' '}
                <strong className="font-semibold text-[#92400E]">
                  {formatCurrencyEUR(filteredTotals.pending)}
                </strong>
              </span>
              <span>
                Total:{' '}
                <strong className="font-semibold text-[#0F172A]">
                  {formatCurrencyEUR(filteredTotals.total)}
                </strong>
              </span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
