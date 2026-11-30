import { useMemo, useState } from 'react';
import { Trophy, Users, Waves } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CalendarEvent, EventType } from '../types/calendar';
import { EVENT_TYPE_THEME } from '../utils/eventTypeTheme';
import { MONTHS_PT, MONTHS_SHORT_PT, formatCurrencyEUR } from '../utils/formatters';

interface CumulativeMonthRow {
  index: number;
  name: string;
  short: string;
  monthTotal: number;
  cumulativePaid: number;
  cumulativePending: number;
  cumulativeTotal: number;
}

const axisCurrencyFormatter = new Intl.NumberFormat('pt-PT', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
});

interface CumulativeTooltipProps {
  active?: boolean;
  year: number;
  payload?: Array<{ payload?: CumulativeMonthRow }>;
}

function CumulativeTooltip({ active, year, payload }: CumulativeTooltipProps) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;

  return (
    <div className="w-52 bg-[#0F172A] text-white rounded-lg p-3 text-xs border border-slate-700">
      <p className="font-semibold pb-1.5 mb-1.5 border-b border-slate-700">
        Até {row.name} {year}
      </p>
      <div className="space-y-1 tabular-nums">
        <div className="flex justify-between gap-3">
          <span className="text-slate-300">No mês:</span>
          <span className="text-slate-100 font-medium">
            {formatCurrencyEUR(row.monthTotal)}
          </span>
        </div>
        <div className="flex justify-between gap-3">
          <span className="text-slate-300">Pago acum.:</span>
          <span className="text-emerald-400 font-medium">
            {formatCurrencyEUR(row.cumulativePaid)}
          </span>
        </div>
        <div className="flex justify-between gap-3">
          <span className="text-slate-300">Pend. acum.:</span>
          <span className="text-[#f2bf3f] font-medium">
            {formatCurrencyEUR(row.cumulativePending)}
          </span>
        </div>
        <div className="flex justify-between gap-3 pt-1 mt-1 border-t border-slate-700 font-semibold">
          <span>Total acumulado:</span>
          <span>{formatCurrencyEUR(row.cumulativeTotal)}</span>
        </div>
      </div>
    </div>
  );
}

interface FinancialSummaryProps {
  year: number;
  events: CalendarEvent[];
}

export function FinancialSummary({ year, events }: FinancialSummaryProps) {
  const [hoveredMonth, setHoveredMonth] = useState<number | null>(null);

  const monthlyData = useMemo(() => {
    const months = MONTHS_PT.map((name, idx) => ({
      index: idx,
      name,
      short: MONTHS_SHORT_PT[idx],
      paid: 0,
      pending: 0,
      total: 0,
      count: 0,
    }));

    const yearPrefix = `${year}-`;
    for (const ev of events) {
      if (!ev.date.startsWith(yearPrefix)) continue;
      const mIdx = Number(ev.date.split('-')[1]) - 1;
      if (mIdx >= 0 && mIdx < 12) {
        months[mIdx].count += 1;
        if (ev.type !== 'Reunião') {
          months[mIdx].total += ev.amount;
          if (ev.status === 'Pago') {
            months[mIdx].paid += ev.amount;
          } else {
            months[mIdx].pending += ev.amount;
          }
        }
      }
    }

    return months;
  }, [events, year]);

  const maxMonthlyTotal = useMemo(() => {
    const maxVal = Math.max(
      ...monthlyData.map((m) => Math.max(0, m.paid) + Math.max(0, m.pending)),
      100
    );
    return maxVal;
  }, [monthlyData]);

  const typeBreakdown = useMemo(() => {
    const types: EventType[] = ['Jogo', 'Reunião', 'Torneio'];
    const grandTotal = events
      .filter((e) => e.type !== 'Reunião')
      .reduce((sum, e) => sum + e.amount, 0);

    return types.map((type) => {
      const list = events.filter((e) => e.type === type);
      const isMeeting = type === 'Reunião';
      const total = isMeeting ? 0 : list.reduce((sum, e) => sum + e.amount, 0);
      const paid = isMeeting
        ? 0
        : list
            .filter((e) => e.status === 'Pago')
            .reduce((sum, e) => sum + e.amount, 0);
      const pending = isMeeting
        ? 0
        : list
            .filter((e) => e.status === 'Pendente')
            .reduce((sum, e) => sum + e.amount, 0);
      const share =
        !isMeeting && grandTotal > 0 ? Math.round((total / grandTotal) * 100) : 0;
      return { type, count: list.length, total, paid, pending, share, isMeeting };
    });
  }, [events]);

  const annualTotals = useMemo(() => {
    return monthlyData.reduce(
      (acc, m) => ({
        count: acc.count + m.count,
        paid: acc.paid + m.paid,
        pending: acc.pending + m.pending,
        total: acc.total + m.total,
      }),
      { count: 0, paid: 0, pending: 0, total: 0 }
    );
  }, [monthlyData]);

  const cumulativeMonthlyData = useMemo<CumulativeMonthRow[]>(() => {
    let runningPaid = 0;
    let runningPending = 0;
    let runningTotal = 0;

    return monthlyData.map((m) => {
      runningPaid += m.paid;
      runningPending += m.pending;
      runningTotal += m.total;
      return {
        index: m.index,
        name: m.name,
        short: m.short,
        monthTotal: m.total,
        cumulativePaid: runningPaid,
        cumulativePending: runningPending,
        cumulativeTotal: runningTotal,
      };
    });
  }, [monthlyData]);

  const hasNegativeCumulative = useMemo(
    () =>
      cumulativeMonthlyData.some(
        (m) => m.cumulativePaid < 0 || m.cumulativePending < 0
      ),
    [cumulativeMonthlyData]
  );

  return (
    <section aria-label={`Resumo financeiro de ${year}`} className="space-y-5">
      {/* Monthly Revenue Chart + Breakdown by Type */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Monthly Bar Chart */}
        <div className="xl:col-span-2 bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-semibold text-[#0F172A]">
                Evolução Mensal de Rendimentos ({year})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Comparação mensal entre valores recebidos e pendentes
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600 shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#059669]" aria-hidden="true" />
                <span>Pago</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#f2bf3f]" aria-hidden="true" />
                <span>Pendente</span>
              </span>
            </div>
          </div>

          <div className="pt-6 pb-2">
            <div className="grid grid-cols-12 gap-2 sm:gap-3 items-end h-56">
              {monthlyData.map((m) => {
                const positivePaid = Math.max(0, m.paid);
                const positivePending = Math.max(0, m.pending);
                const totalHeightPct = Math.min(
                  100,
                  ((positivePaid + positivePending) / maxMonthlyTotal) * 100
                );
                const paidPctOfBar =
                  positivePaid + positivePending > 0
                    ? (positivePaid / (positivePaid + positivePending)) * 100
                    : 0;
                const pendingPctOfBar = 100 - paidPctOfBar;
                const isHovered = hoveredMonth === m.index;

                return (
                  <div
                    key={m.short}
                    onMouseEnter={() => setHoveredMonth(m.index)}
                    onMouseLeave={() => setHoveredMonth(null)}
                    className="relative h-full flex flex-col items-center justify-end group"
                  >
                    {isHovered && (
                      <div
                        role="tooltip"
                        className="hidden sm:block absolute bottom-full mb-2 z-20 w-44 bg-[#0F172A] text-white rounded-lg p-2.5 text-xs pointer-events-none"
                      >
                        <p className="font-semibold pb-1 mb-1 border-b border-slate-700">
                          {m.name} {year}
                        </p>
                        <div className="space-y-0.5 tabular-nums">
                          <div className="flex justify-between">
                            <span className="text-slate-300">Recebido:</span>
                            <span className="text-emerald-400 font-medium">
                              {formatCurrencyEUR(m.paid)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-300">Pendente:</span>
                            <span className="text-[#f2bf3f] font-medium">
                              {formatCurrencyEUR(m.pending)}
                            </span>
                          </div>
                          <div className="flex justify-between pt-1 border-t border-slate-700 font-semibold">
                            <span>Total:</span>
                            <span>{formatCurrencyEUR(m.total)}</span>
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="w-full max-w-8 flex-1 flex items-end justify-center">
                      {positivePaid + positivePending > 0 ? (
                        <div
                          style={{ height: `${Math.max(totalHeightPct, 6)}%` }}
                          className="w-full rounded-t-md overflow-hidden flex flex-col justify-end transition-opacity group-hover:opacity-90"
                        >
                          {positivePending > 0 && (
                            <div
                              style={{ height: `${pendingPctOfBar}%` }}
                              className="w-full bg-[#f2bf3f]"
                            />
                          )}
                          {positivePaid > 0 && (
                            <div
                              style={{ height: `${paidPctOfBar}%` }}
                              className="w-full bg-[#059669]"
                            />
                          )}
                        </div>
                      ) : (
                        <div className="w-full h-1 rounded-full bg-slate-100" />
                      )}
                    </div>

                    <span className="mt-2 text-[11px] font-medium text-slate-500 tabular-nums">
                      {m.short}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Breakdown by Category */}
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A] pb-4 border-b border-slate-100">
              Rendimentos por Tipologia
            </h2>
            <div className="divide-y divide-slate-100 mt-1">
              {typeBreakdown.map((item) => {
                const theme = EVENT_TYPE_THEME[item.type];
                const Icon =
                  item.type === 'Jogo'
                    ? Trophy
                    : item.type === 'Torneio'
                      ? Waves
                      : Users;
                return (
                  <div key={item.type} className="py-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-2.5 h-2.5 rounded-full shrink-0 ${theme.dotClass}`}
                          aria-hidden="true"
                        />
                        <Icon className={`w-4 h-4 ${theme.iconClass}`} aria-hidden="true" />
                        <span className={`text-sm font-semibold ${theme.textClass}`}>
                          {item.type}
                        </span>
                        <span className="text-xs text-slate-500 tabular-nums">
                          · {item.count} {item.count === 1 ? 'evento' : 'eventos'}
                        </span>
                      </div>
                      <span className="text-sm font-semibold text-[#0F172A] tabular-nums">
                        {item.isMeeting ? '—' : formatCurrencyEUR(item.total)}
                      </span>
                    </div>

                    {item.isMeeting ? (
                      <p className="text-xs text-slate-500">
                        As reuniões não têm valor financeiro associado.
                      </p>
                    ) : (
                      <>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            style={{ width: `${Math.max(0, Math.min(100, item.share))}%` }}
                            className={`h-full rounded-full ${theme.barClass}`}
                          />
                        </div>

                        <div className="flex items-center justify-between text-xs text-slate-500 tabular-nums">
                          <span>{item.share}% do total anual</span>
                          <span>
                            Pago: <strong className="text-[#047857] font-medium">{formatCurrencyEUR(item.paid)}</strong>
                            <span className="mx-1.5" aria-hidden="true">·</span>
                            Pend.: <strong className="text-[#92400E] font-medium">{formatCurrencyEUR(item.pending)}</strong>
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Cumulative Monthly Earnings Bar Chart (Recharts) */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              Rendimentos Acumulados ao Longo do Ano ({year})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Soma acumulada mês a mês dos rendimentos registados até dezembro de {year}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 shrink-0 tabular-nums">
            {!hasNegativeCumulative ? (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#059669]" aria-hidden="true" />
                  <span>Pago acumulado</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#f2bf3f]" aria-hidden="true" />
                  <span>Pendente acumulado</span>
                </span>
              </>
            ) : (
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#0F172A]" aria-hidden="true" />
                <span>Total acumulado</span>
              </span>
            )}
            <span className="font-semibold text-[#0F172A] pl-2 border-l border-slate-200">
              Total: {formatCurrencyEUR(annualTotals.total)}
            </span>
          </div>
        </div>

        <div className="w-full h-72 pt-1">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart
              data={cumulativeMonthlyData}
              margin={{ top: 12, right: 12, left: 4, bottom: 4 }}
              barCategoryGap="22%"
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#E2E8F0"
              />
              <XAxis
                dataKey="short"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#64748B', fontSize: 12 }}
                dy={6}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                width={68}
                tick={{ fill: '#64748B', fontSize: 12 }}
                tickFormatter={(val: number) => axisCurrencyFormatter.format(val)}
              />
              <Tooltip
                cursor={{ fill: '#F1F5F9' }}
                content={<CumulativeTooltip year={year} />}
              />
              {hasNegativeCumulative ? (
                <Bar
                  dataKey="cumulativeTotal"
                  name="Total acumulado"
                  fill="#0F172A"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={38}
                />
              ) : (
                <>
                  <Bar
                    dataKey="cumulativePaid"
                    name="Pago acumulado"
                    stackId="cumulative"
                    fill="#059669"
                    maxBarSize={38}
                  />
                  <Bar
                    dataKey="cumulativePending"
                    name="Pendente acumulado"
                    stackId="cumulative"
                    fill="#f2bf3f"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={38}
                  />
                </>
              )}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Monthly Ledger Table */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#0F172A]">
            Mapa Mensal de Faturação ({year})
          </h2>
          <span className="text-xs text-slate-500 tabular-nums">
            Valores expressos em euros (€)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Mês</th>
                <th className="py-3 px-4 text-right">Eventos</th>
                <th className="py-3 px-4 text-right">Recebido</th>
                <th className="py-3 px-4 text-right">Pendente</th>
                <th className="py-3 px-4 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm tabular-nums">
              {monthlyData.map((m) => (
                <tr key={m.name} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-2.5 px-4 font-medium text-[#0F172A]">{m.name}</td>
                  <td className="py-2.5 px-4 text-right text-slate-600">{m.count}</td>
                  <td className="py-2.5 px-4 text-right text-[#047857] font-medium">
                    {formatCurrencyEUR(m.paid)}
                  </td>
                  <td className="py-2.5 px-4 text-right text-[#92400E] font-medium">
                    {formatCurrencyEUR(m.pending)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-semibold text-[#0F172A]">
                    {formatCurrencyEUR(m.total)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-[#E2E8F0] bg-slate-50 text-sm font-semibold text-[#0F172A] tabular-nums">
                <td className="py-3 px-4">Total Anual ({year})</td>
                <td className="py-3 px-4 text-right">{annualTotals.count}</td>
                <td className="py-3 px-4 text-right text-[#047857]">
                  {formatCurrencyEUR(annualTotals.paid)}
                </td>
                <td className="py-3 px-4 text-right text-[#92400E]">
                  {formatCurrencyEUR(annualTotals.pending)}
                </td>
                <td className="py-3 px-4 text-right">
                  {formatCurrencyEUR(annualTotals.total)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </section>
  );
}
