import { CalendarCheck2, CheckCircle2, Clock, Wallet } from 'lucide-react';
import type { CalendarEvent } from '../types/calendar';
import { EVENT_TYPE_THEME } from '../utils/eventTypeTheme';
import { formatCurrencyEUR } from '../utils/formatters';

interface KpiSummaryProps {
  year: number;
  events: CalendarEvent[];
}

export function KpiSummary({ year, events }: KpiSummaryProps) {
  const billableEvents = events.filter((ev) => ev.type !== 'Reunião');
  const totalEarned = billableEvents.reduce((sum, ev) => sum + ev.amount, 0);
  const paidEvents = billableEvents.filter((ev) => ev.status === 'Pago');
  const pendingEvents = billableEvents.filter((ev) => ev.status === 'Pendente');

  const totalPaid = paidEvents.reduce((sum, ev) => sum + ev.amount, 0);
  const totalPending = pendingEvents.reduce((sum, ev) => sum + ev.amount, 0);

  const gamesCount = events.filter((ev) => ev.type === 'Jogo').length;
  const meetingsCount = events.filter((ev) => ev.type === 'Reunião').length;
  const tournamentsCount = events.filter((ev) => ev.type === 'Torneio').length;

  const paidPercentage =
    totalEarned > 0 ? Math.round((totalPaid / totalEarned) * 100) : 0;

  return (
    <section aria-label={`Resumo financeiro de ${year}`} className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col justify-between gap-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-slate-600">Total Anual ({year})</span>
          <Wallet className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
        </div>
        <div>
          <p className="text-2xl font-semibold tracking-tight text-[#0F172A] tabular-nums">
            {formatCurrencyEUR(totalEarned)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {events.length === 1 ? '1 evento registado' : `${events.length} eventos registados`}
          </p>
        </div>
      </div>

      <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col justify-between gap-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-slate-600">Total Recebido</span>
          <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" aria-hidden="true" />
        </div>
        <div>
          <p className="text-2xl font-semibold tracking-tight text-[#047857] tabular-nums">
            {formatCurrencyEUR(totalPaid)}
          </p>
          <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 tabular-nums">
            <span>{paidPercentage}% recebido</span>
            <span aria-hidden="true">·</span>
            <span>{paidEvents.length === 1 ? '1 pago' : `${paidEvents.length} pagos`}</span>
          </div>
        </div>
      </div>

      <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col justify-between gap-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-slate-600">Valor Pendente</span>
          <Clock className="w-4 h-4 text-[#D99B16] shrink-0" aria-hidden="true" />
        </div>
        <div>
          <p className="text-2xl font-semibold tracking-tight text-[#92400E] tabular-nums">
            {formatCurrencyEUR(totalPending)}
          </p>
          <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 tabular-nums">
            <span
              className="inline-block w-2 h-2 rounded-full bg-[#f2bf3f] shrink-0"
              aria-hidden="true"
            />
            <span>
              {pendingEvents.length === 1
                ? '1 evento por receber'
                : `${pendingEvents.length} eventos por receber`}
            </span>
          </div>
        </div>
      </div>

      <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col justify-between gap-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-slate-600">Atividade no Ano</span>
          <CalendarCheck2 className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
        </div>
        <div>
          <p className="text-2xl font-semibold tracking-tight text-[#0F172A] tabular-nums">
            {events.length}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-600 tabular-nums">
            <span className="inline-flex items-center gap-1">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${EVENT_TYPE_THEME.Jogo.dotClass}`}
                aria-hidden="true"
              />
              <span>{gamesCount} {gamesCount === 1 ? 'Jogo' : 'Jogos'}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${EVENT_TYPE_THEME.Reunião.dotClass}`}
                aria-hidden="true"
              />
              <span>{meetingsCount} {meetingsCount === 1 ? 'Reunião' : 'Reuniões'}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${EVENT_TYPE_THEME.Torneio.dotClass}`}
                aria-hidden="true"
              />
              <span>{tournamentsCount} {tournamentsCount === 1 ? 'Torneio' : 'Torneios'}</span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
