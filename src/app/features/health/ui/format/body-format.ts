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
