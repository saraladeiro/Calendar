import type { CalendarEvent, EventType } from '../types/calendar';
import { formatDatePT } from './formatters';
import { clearAccessToken } from './googleAuth';

const CALENDAR_API_BASE =
  'https://www.googleapis.com/calendar/v3/calendars/primary/events';

export interface GoogleCalendarEventItem {
  id: string;
  summary: string;
  date: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
  description: string;
  location: string;
  htmlLink?: string;
}

interface GoogleEventDateTime {
  date?: string;
  dateTime?: string;
}

interface RawGoogleEvent {
  id?: string;
  status?: string;
  summary?: string;
  description?: string;
  location?: string;
  htmlLink?: string;
  start?: GoogleEventDateTime;
  end?: GoogleEventDateTime;
}

export class GoogleAuthExpiredError extends Error {
  constructor() {
    super('A sessão do Google Calendar expirou. Inicie sessão novamente.');
    this.name = 'GoogleAuthExpiredError';
  }
}

async function handleGoogleResponse<T>(res: Response): Promise<T> {
  if (res.status === 401) {
    clearAccessToken();
    throw new GoogleAuthExpiredError();
  }
  if (!res.ok) {
    let message = `Erro na comunicação com o Google Calendar (${res.status}).`;
    try {
      const errBody = (await res.json()) as { error?: { message?: string } };
      if (errBody?.error?.message) {
        message = errBody.error.message;
      }
    } catch {
      // Ignore JSON parse failure
    }
    throw new Error(message);
  }
  if (res.status === 204) {
    return undefined as T;
  }
  return (await res.json()) as T;
}

function addOneDay(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + 1));
  return dt.toISOString().slice(0, 10);
}

function subtractOneDay(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d - 1));
  return dt.toISOString().slice(0, 10);
}

export function inferEventTypeFromText(summary: string, description: string): EventType {
  const text = `${summary} ${description}`.toLowerCase();
  if (text.includes('reunião') || text.includes('reuniao') || text.includes('conselho')) {
    return 'Reunião';
  }
  if (text.includes('torneio') || text.includes('natação') || text.includes('natacao') || text.includes('piscina')) {
    return 'Torneio';
  }
  return 'Jogo';
}

export async function fetchGoogleEventsForYear(
  accessToken: string,
  year: number
): Promise<GoogleCalendarEventItem[]> {
  const params = new URLSearchParams({
    timeMin: `${year}-01-01T00:00:00Z`,
    timeMax: `${year}-12-31T23:59:59Z`,
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '250',
  });

  const res = await fetch(`${CALENDAR_API_BASE}?${params.toString()}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  const data = await handleGoogleResponse<{ items?: RawGoogleEvent[] }>(res);
  const items = data.items ?? [];

  const mapped: GoogleCalendarEventItem[] = [];
  for (const item of items) {
    if (!item.id || item.status === 'cancelled') continue;
    const rawStart = item.start?.date || item.start?.dateTime;
    if (!rawStart) continue;
    const isoDate = rawStart.slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) continue;

    let endDate: string | undefined;
    if (item.end?.date && /^\d{4}-\d{2}-\d{2}$/.test(item.end.date)) {
      const inclusiveEnd = subtractOneDay(item.end.date);
      if (inclusiveEnd > isoDate) {
        endDate = inclusiveEnd;
      }
    } else if (item.end?.dateTime) {
      const endPart = item.end.dateTime.slice(0, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(endPart) && endPart > isoDate) {
        endDate = endPart;
      }
    }

    mapped.push({
      id: item.id,
      summary: item.summary?.trim() || '(Sem título)',
      date: isoDate,
      ...(endDate ? { endDate } : {}),
      description: item.description?.trim() || '',
      location: item.location?.trim() || '',
      htmlLink: item.htmlLink,
    });
  }

  return mapped;
}

function buildGoogleEventPayload(ev: CalendarEvent) {
  const lines: string[] = [`Tipo: ${ev.type}`];
  if (ev.type !== 'Reunião') {
    const statusText =
      ev.status === 'Pago' && ev.paidDate
        ? `Pago em ${formatDatePT(ev.paidDate)}`
        : ev.status;
    const amountText =
      ev.amount === 0
        ? 'Valor por definir'
        : `${ev.amount.toFixed(2).replace('.', ',')} €`;
    lines.push(`${amountText} (${statusText})`);
  }
  if (ev.notes.trim()) {
    lines.push('', ev.notes.trim());
  }

  const lastDay = ev.endDate && ev.endDate > ev.date ? ev.endDate : ev.date;

  return {
    summary: ev.title,
    description: lines.join('\n'),
    start: { date: ev.date },
    end: { date: addOneDay(lastDay) },
  };
}

export async function createGoogleEvent(
  accessToken: string,
  event: CalendarEvent
): Promise<string> {
  const res = await fetch(CALENDAR_API_BASE, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(buildGoogleEventPayload(event)),
  });

  const created = await handleGoogleResponse<RawGoogleEvent>(res);
  if (!created.id) {
    throw new Error('O Google Calendar não devolveu o identificador do evento criado.');
  }
  return created.id;
}

export async function updateGoogleEvent(
  accessToken: string,
  googleEventId: string,
  event: CalendarEvent
): Promise<void> {
  const res = await fetch(
    `${CALENDAR_API_BASE}/${encodeURIComponent(googleEventId)}`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(buildGoogleEventPayload(event)),
    }
  );
  await handleGoogleResponse<RawGoogleEvent>(res);
}

export async function deleteGoogleEvent(
  accessToken: string,
  googleEventId: string
): Promise<void> {
  const res = await fetch(
    `${CALENDAR_API_BASE}/${encodeURIComponent(googleEventId)}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );
  await handleGoogleResponse<void>(res);
}
