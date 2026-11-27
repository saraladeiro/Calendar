import type { EventType } from '../types/calendar';

export interface EventTypeTheme {
  label: string;
  dotClass: string;
  barClass: string;
  textClass: string;
  bgClass: string;
  borderClass: string;
  iconClass: string;
  activeButtonClass: string;
}

export const EVENT_TYPE_THEME: Record<EventType, EventTypeTheme> = {
  Jogo: {
    label: 'Jogo',
    dotClass: 'bg-[#960905]',
    barClass: 'bg-[#960905]',
    textClass: 'text-[#960905]',
    bgClass: 'bg-[#FEF2F2]',
    borderClass: 'border-[#FECACA]',
    iconClass: 'text-[#960905]',
    activeButtonClass: 'bg-[#FEF2F2] text-[#960905] border-[#960905]',
  },
  Reunião: {
    label: 'Reunião',
    dotClass: 'bg-[#C026D3]',
    barClass: 'bg-[#C026D3]',
    textClass: 'text-[#86198F]',
    bgClass: 'bg-fuchsia-50',
    borderClass: 'border-fuchsia-200',
    iconClass: 'text-[#C026D3]',
    activeButtonClass: 'bg-fuchsia-50 text-[#86198F] border-[#C026D3]',
  },
  Torneio: {
    label: 'Torneio',
    dotClass: 'bg-[#0284C7]',
    barClass: 'bg-[#0284C7]',
    textClass: 'text-[#0369A1]',
    bgClass: 'bg-sky-50',
    borderClass: 'border-sky-200',
    iconClass: 'text-[#0284C7]',
    activeButtonClass: 'bg-sky-50 text-[#0369A1] border-[#0284C7]',
  },
};

export const EVENT_TYPE_LIST: EventType[] = ['Jogo', 'Reunião', 'Torneio'];
