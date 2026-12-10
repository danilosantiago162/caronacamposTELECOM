import type { RideStatus } from '@carona/shared';
import type { BadgeTone } from '@/components/ui';

export const rideStatusUi: Record<RideStatus, { label: string; tone: BadgeTone }> = {
  aberta: { label: 'Aberta', tone: 'info' },
  lotada: { label: 'Lotada', tone: 'warning' },
  em_andamento: { label: 'Em andamento', tone: 'success' },
  concluida: { label: 'Concluída', tone: 'neutral' },
  cancelada: { label: 'Cancelada', tone: 'danger' },
};

const pad = (n: number) => String(n).padStart(2, '0');
const weekdays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const months = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** "7h20" */
export function formatTime(date: Date) {
  return `${date.getHours()}h${pad(date.getMinutes())}`;
}

/** "Sex, 23 out" (formatação manual: não depende do Intl do Hermes) */
export function formatDay(date: Date) {
  return `${weekdays[date.getDay()]}, ${date.getDate()} ${months[date.getMonth()]}`;
}

export function formatDateTime(date: Date) {
  return `${formatDay(date)} · ${formatTime(date)}`;
}

export function formatDuration(min: number) {
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)}h${pad(min % 60)}`;
}

/** Nome curto de um endereço: "Praça Afonso Pena - Tijuca, Rio..." -> "Praça Afonso Pena" */
export function shortPlace(address: string) {
  return address.split(/ - |, /)[0] ?? address;
}

/** "31/08/2027" */
export function formatFullDate(date: Date) {
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

/** Data local (sem fuso) no formato do Postgres: "2027-08-31" */
export function toIsoDate(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
