import type { CalendarEvent, EventType, PaymentStatus } from '../types/calendar';

export const MONTHS_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const;

export const MONTHS_SHORT_PT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
] as const;

export const WEEKDAYS_SHORT_PT = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'] as const;

const eurFormatter = new Intl.NumberFormat('pt-PT', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  useGrouping: true,
});

export function formatCurrencyEUR(value: number): string {
  const normalized = Object.is(value, -0) ? 0 : value;
  return eurFormatter.format(normalized);
}

export function formatDatePT(isoDate: string): string {
  const [y, m, d] = isoDate.split('-');
  if (!y || !m || !d) return isoDate;
  return `${d}/${m}/${y}`;
}

export function parseDatePTInput(raw: string): string | null {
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

export function formatDateRangePT(startDate: string, endDate?: string): string {
  if (!endDate || endDate <= startDate) {
    return formatDatePT(startDate);
  }
  return `${formatDatePT(startDate)} – ${formatDatePT(endDate)}`;
}

export function getEventDayCount(startDate: string, endDate?: string): number {
  if (!endDate || endDate <= startDate) return 1;
  const [sy, sm, sd] = startDate.split('-').map(Number);
  const [ey, em, ed] = endDate.split('-').map(Number);
  const startUtc = Date.UTC(sy, sm - 1, sd);
  const endUtc = Date.UTC(ey, em - 1, ed);
  const diffDays = Math.round((endUtc - startUtc) / 86_400_000) + 1;
  return Math.max(1, diffDays);
}

export function expandEventDates(startDate: string, endDate?: string): string[] {
  if (!endDate || endDate <= startDate) return [startDate];
  const [sy, sm, sd] = startDate.split('-').map(Number);
  const [ey, em, ed] = endDate.split('-').map(Number);
  const startUtc = Date.UTC(sy, sm - 1, sd);
  const endUtc = Date.UTC(ey, em - 1, ed);
  const totalDays = Math.min(366, Math.round((endUtc - startUtc) / 86_400_000) + 1);

  const dates: string[] = [];
  for (let i = 0; i < totalDays; i++) {
    const dt = new Date(startUtc + i * 86_400_000);
    dates.push(dt.toISOString().slice(0, 10));
  }
  return dates;
}

export function isEventOnDate(ev: CalendarEvent, isoDate: string): boolean {
  if (!ev.endDate || ev.endDate <= ev.date) {
    return ev.date === isoDate;
  }
  return isoDate >= ev.date && isoDate <= ev.endDate;
}

export function isEventInYear(ev: CalendarEvent, year: number): boolean {
  const prefix = `${year}-`;
  if (ev.date.startsWith(prefix)) return true;
  if (ev.endDate && ev.endDate.startsWith(prefix)) return true;
  return false;
}

export function formatLongDatePT(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(y, m - 1, d);
  const formatted = new Intl.DateTimeFormat('pt-PT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function getDaysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

/**
 * Returns 0 for Monday ... 6 for Sunday
 */
export function getFirstWeekdayMondayOffset(year: number, monthIndex: number): number {
  const jsDay = new Date(year, monthIndex, 1).getDay();
  return (jsDay + 6) % 7;
}

export function toISODate(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

export function getTodayISO(): string {
  const now = new Date();
  return toISODate(now.getFullYear(), now.getMonth(), now.getDate());
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `evt_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function escapeCsvCell(value: string): string {
  const safe = value.replace(/"/g, '""');
  return `"${safe}"`;
}

export function exportEventsToCSV(events: CalendarEvent[], filename: string): void {
  const headers = [
    'Data Início',
    'Data Fim',
    'Título',
    'Tipo',
    'Valor (EUR)',
    'Estado',
    'Data Pagamento',
    'Notas',
  ];
  const sorted = [...events].sort((a, b) => a.date.localeCompare(b.date));
  const rows = sorted.map((ev) => [
    escapeCsvCell(formatDatePT(ev.date)),
    escapeCsvCell(formatDatePT(ev.endDate && ev.endDate > ev.date ? ev.endDate : ev.date)),
    escapeCsvCell(ev.title),
    escapeCsvCell(ev.type),
    escapeCsvCell(ev.type === 'Reunião' ? '—' : ev.amount.toFixed(2).replace('.', ',')),
    escapeCsvCell(ev.type === 'Reunião' ? '—' : ev.status),
    escapeCsvCell(
      ev.type !== 'Reunião' && ev.status === 'Pago' && ev.paidDate
        ? formatDatePT(ev.paidDate)
        : '—'
    ),
    escapeCsvCell(ev.notes || ''),
  ]);

  const csvContent =
    '\uFEFF' + [headers.map(escapeCsvCell).join(';'), ...rows.map((r) => r.join(';'))].join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, filename);
}

export function exportEventsToJSON(events: CalendarEvent[], filename: string): void {
  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    events: [...events].sort((a, b) => a.date.localeCompare(b.date)),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  triggerDownload(blob, filename);
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

const VALID_TYPES: EventType[] = ['Jogo', 'Reunião', 'Torneio'];
const VALID_STATUSES: PaymentStatus[] = ['Pago', 'Pendente'];

export function parseImportedJSON(rawText: string): CalendarEvent[] {
  const parsed: unknown = JSON.parse(rawText);
  const rawList: unknown[] = Array.isArray(parsed)
    ? parsed
    : typeof parsed === 'object' &&
        parsed !== null &&
        'events' in parsed &&
        Array.isArray((parsed as { events: unknown }).events)
      ? (parsed as { events: unknown[] }).events
      : [];

  if (
    rawList.length === 0 &&
    !Array.isArray(parsed) &&
    !(typeof parsed === 'object' && parsed !== null && 'events' in parsed)
  ) {
    throw new Error('O ficheiro JSON não tem o formato esperado.');
  }

  const validEvents: CalendarEvent[] = [];
  for (const item of rawList) {
    if (typeof item !== 'object' || item === null) continue;
    const obj = item as Record<string, unknown>;
    const date =
      typeof obj.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.date)
        ? obj.date
        : null;
    const endDate =
      typeof obj.endDate === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(obj.endDate) &&
      date &&
      obj.endDate > date
        ? obj.endDate
        : undefined;
    const title =
      typeof obj.title === 'string' && obj.title.trim().length > 0
        ? obj.title.trim()
        : null;
    const type = VALID_TYPES.includes(obj.type as EventType)
      ? (obj.type as EventType)
      : 'Jogo';
    const status = VALID_STATUSES.includes(obj.status as PaymentStatus)
      ? (obj.status as PaymentStatus)
      : 'Pendente';
    const amount =
      typeof obj.amount === 'number' && Number.isFinite(obj.amount)
        ? obj.amount
        : typeof obj.amount === 'string' &&
            Number.isFinite(Number(obj.amount.replace(',', '.')))
          ? Number(obj.amount.replace(',', '.'))
          : null;
    const notes = typeof obj.notes === 'string' ? obj.notes : '';
    const id =
      typeof obj.id === 'string' && obj.id.trim().length > 0
        ? obj.id
        : generateId();
    const createdAt =
      typeof obj.createdAt === 'string' && obj.createdAt.length > 0
        ? obj.createdAt
        : new Date().toISOString();
    const googleEventId =
      typeof obj.googleEventId === 'string' && obj.googleEventId.length > 0
        ? obj.googleEventId
        : undefined;
    const paidDate =
      typeof obj.paidDate === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(obj.paidDate) &&
      type !== 'Reunião' &&
      status === 'Pago'
        ? obj.paidDate
        : undefined;

    if (date && title && amount !== null) {
      validEvents.push({
        id,
        date,
        ...(endDate ? { endDate } : {}),
        title,
        type,
        amount,
        status,
        ...(paidDate ? { paidDate } : {}),
        notes,
        createdAt,
        ...(googleEventId ? { googleEventId } : {}),
      });
    }
  }

  return validEvents;
}
