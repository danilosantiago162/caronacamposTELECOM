import { formatDay, formatTime } from '@/features/rides/format';

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

/** "Hoje", "Ontem" ou "Sex, 11 dez" (separador de dias dentro da conversa). */
export function formatChatDay(iso: string) {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (sameDay(date, today)) return 'Hoje';
  if (sameDay(date, yesterday)) return 'Ontem';
  return formatDay(date);
}

/** Horário na lista de conversas: "14h05" hoje, senão o dia. */
export function formatConversationTime(iso: string) {
  const day = formatChatDay(iso);
  return day === 'Hoje' ? formatTime(new Date(iso)) : day;
}

export function isSameChatDay(a: string, b: string) {
  return sameDay(new Date(a), new Date(b));
}
