/**
 * Código de barras del envase (GTIN): EAN-8, UPC-A y EAN-13, los tres que se ven en el súper.
 *
 * El código se guarda y se compara como texto de dígitos exactos. Nunca como número: un UPC-A
 * empieza en 0 y convertirlo a número se come ese cero.
 */
export const GTIN_LENGTH = {
  EAN8: 8,
  UPC_A: 12,
  EAN13: 13,
} as const;

export type GtinLength = (typeof GTIN_LENGTH)[keyof typeof GTIN_LENGTH];

export const GTIN_LENGTHS: readonly GtinLength[] = [GTIN_LENGTH.EAN8, GTIN_LENGTH.UPC_A, GTIN_LENGTH.EAN13];

const DIGITS = /^\d+$/;

/**
 * Lo que se escribe a mano suele venir con espacios o guiones de más. Esto los saca y nada más:
 * no agrega ceros ni completa el largo.
 */
export function normalizeGtin(raw: string): string {
  return raw.replace(/[\s-]/g, '');
}

/** Dígito verificador GS1: los dígitos salvo el último, pesados 3 y 1 de derecha a izquierda. */
export function gtinCheckDigit(digits: string): number {
  let sum = 0;
  let weight = 3;
  for (let index = digits.length - 2; index >= 0; index -= 1) {
    sum += Number(digits[index]) * weight;
    weight = weight === 3 ? 1 : 3;
  }
  return (10 - (sum % 10)) % 10;
}

function isGtinLength(length: number): length is GtinLength {
  return (GTIN_LENGTHS as readonly number[]).includes(length);
}

/** `true` si `value` ya es un GTIN normalizado y su dígito verificador cierra. */
export function isGtin(value: string): boolean {
  if (!DIGITS.test(value) || !isGtinLength(value.length)) return false;
  return gtinCheckDigit(value) === Number(value[value.length - 1]);
}
