import type { RideDirection } from '@carona/shared';

export type TimeWindow = 'all' | 'early' | 'morning' | 'afternoon' | 'night';

export const timeWindows: readonly {
  value: TimeWindow;
  label: string;
  from: number;
  to: number;
}[] = [
  { value: 'all', label: 'Qualquer horário', from: 0, to: 24 },
  { value: 'early', label: '5h – 9h', from: 5, to: 9 },
  { value: 'morning', label: '9h – 12h', from: 9, to: 12 },
  { value: 'afternoon', label: '12h – 18h', from: 12, to: 18 },
  { value: 'night', label: '18h – 24h', from: 18, to: 24 },
];

export type RideSearch = {
  direction: RideDirection;
  campusId: string | null;
  /** 'YYYY-MM-DD' no horário local */
  day: string;
  neighborhood: string | null;
  timeWindow: TimeWindow;
};

const pad = (n: number) => String(n).padStart(2, '0');

export function toDayKey(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Início e fim do dia local (para filtrar departure_at). */
export function dayRange(day: string) {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  const start = new Date(y, m - 1, d);
  const end = new Date(y, m - 1, d + 1);
  return { start, end };
}

/** Próximos `count` dias a partir de `today`. */
export function nextDays(today: Date, count = 7) {
  return Array.from({ length: count }, (_, i) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    return { key: toDayKey(date), date };
  });
}

export function inTimeWindow(iso: string, window: TimeWindow) {
  const w = timeWindows.find((t) => t.value === window);
  if (!w || window === 'all') return true;
  const hour = new Date(iso).getHours();
  return hour >= w.from && hour < w.to;
}
