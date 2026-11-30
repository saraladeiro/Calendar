export type EventType = 'Jogo' | 'Reunião' | 'Torneio';

export type PaymentStatus = 'Pago' | 'Pendente';

export interface CalendarEvent {
  id: string;
  date: string; // YYYY-MM-DD (data de início)
  endDate?: string; // YYYY-MM-DD (opcional, se ocupar mais de um dia)
  title: string;
  type: EventType;
  amount: number;
  status: PaymentStatus;
  paidDate?: string; // YYYY-MM-DD (data em que foi pago)
  notes: string;
  createdAt: string;
  googleEventId?: string;
  importedFromGoogle?: boolean;
}

export type AppView = 'anual' | 'lista' | 'resumo';

export type StatusFilter = 'Todos' | PaymentStatus;

export type TypeFilter = 'Todos' | EventType;
