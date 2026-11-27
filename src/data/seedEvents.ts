import type { CalendarEvent } from '../types/calendar';

export const SEED_EVENTS: CalendarEvent[] = [
  {
    id: 'seed-2026-jogo-pago-1',
    date: '2026-11-14',
    title: 'FC Paços de Ferreira vs CD Feirense',
    type: 'Jogo',
    amount: 165,
    status: 'Pago',
    notes: 'Árbitro principal — Jornada 11, subsídio de deslocação incluído.',
    createdAt: '2026-11-14T18:30:00.000Z',
  },
  {
    id: 'seed-2026-jogo-pago-2',
    date: '2026-10-18',
    title: 'Académica OAF vs UD Leiria',
    type: 'Jogo',
    amount: 130,
    status: 'Pago',
    notes: 'Estádio Cidade de Coimbra — pagamento liquidado por transferência.',
    createdAt: '2026-10-18T17:00:00.000Z',
  },
  {
    id: 'seed-2026-reuniao-1',
    date: '2026-11-29',
    title: 'Reunião Técnica Conselho de Arbitragem',
    type: 'Reunião',
    amount: 0,
    status: 'Pago',
    notes: 'Análise mensal de lances e preparação física.',
    createdAt: '2026-11-20T10:00:00.000Z',
  },
  {
    id: 'seed-2026-torneio-pendente-1',
    date: '2026-12-06',
    title: 'Torneio Regional Sub-17 — Fase Final',
    type: 'Torneio',
    amount: 210,
    status: 'Pendente',
    notes: 'Três encontros no Complexo Desportivo Municipal.',
    createdAt: '2026-11-22T09:15:00.000Z',
  },
];
