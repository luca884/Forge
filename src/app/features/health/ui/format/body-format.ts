/** Mismo factor que display-weight.pipe.ts. */
export const LB_PER_KG = 2.20462;

export type BodyWeightUnit = 'kg' | 'lb';

/**
 * Lo que el usuario escribió en un campo numérico: null si está vacío; acepta coma decimal. Un texto
 * que no es número da NaN, y la entidad lo rechaza con su mensaje.
 */
export function parseDecimal(text: string): number | null {
  const trimmed = text.trim();
  return trimmed === '' ? null : Number(trimmed.replace(',', '.'));
}

/** El peso escrito en la unidad del perfil, en kg. */
export function weightInputToKg(text: string, unit: BodyWeightUnit): number | null {
  const value = parseDecimal(text);
  return value === null || unit === 'kg' ? value : value / LB_PER_KG;
}

/** El peso guardado (kg) como se muestra para editar: tal cual en kg, con un decimal en lb. */
export function kgToWeightInput(kg: number, unit: BodyWeightUnit): string {
  return unit === 'kg' ? String(kg) : (kg * LB_PER_KG).toFixed(1);
}

/** El peso guardado (kg) en la unidad del perfil, sin redondear (para gráficos). */
export function kgToWeight(kg: number, unit: BodyWeightUnit): number {
  return unit === 'kg' ? kg : kg * LB_PER_KG;
}

const missing = '—';
const oneDecimal = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 });
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** Un peso ya expresado en la unidad del perfil (por ejemplo el de un gráfico): "82,4 kg". */
export function formatWeightValue(weight: number, unit: BodyWeightUnit): string {
  return `${oneDecimal.format(weight)} ${unit}`;
}

export function formatBodyWeight(kg: number | null, unit: BodyWeightUnit): string {
  return kg === null ? missing : formatWeightValue(kgToWeight(kg, unit), unit);
}

export function formatCm(cm: number | null): string {
  return cm === null ? missing : `${oneDecimal.format(cm)} cm`;
}

/** Un día AAAA-MM-DD como "28 nov". */
export function formatDayShort(dayId: string): string {
  const [, month, day] = dayId.split('-').map(Number);
  return `${day} ${MONTHS[(month ?? 1) - 1]}`;
}

/** La diferencia de peso (en kg) en la unidad del perfil, con signo: "+0,6 kg", "−1,3 lb", "0 kg". */
export function formatWeightChange(deltaKg: number, unit: BodyWeightUnit): string {
  const rounded = Math.round(Math.abs(kgToWeight(deltaKg, unit)) * 10) / 10;
  if (rounded === 0) return `0 ${unit}`;
  return `${deltaKg > 0 ? '+' : '−'}${oneDecimal.format(rounded)} ${unit}`;
}
