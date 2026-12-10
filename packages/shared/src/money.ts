const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function formatCents(cents: number): string {
  return brl.format(cents / 100);
}

/** "6,50" | "6.5" | "R$ 6" -> 650 */
export function parseBRLToCents(input: string): number | null {
  const clean = input.replace(/[^\d,.]/g, '').replace(',', '.');
  if (!clean) return null;
  const value = Number(clean);
  return Number.isFinite(value) ? Math.round(value * 100) : null;
}
