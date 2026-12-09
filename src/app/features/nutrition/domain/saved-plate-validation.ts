import { MAX_MEAL_GRAMS } from './meal-entry.entity';
import { MAX_PLATE_NAME_LENGTH, isRecord } from './plate-group';

/** Un alimento del catálogo con los gramos que lleva el plato. */
export interface PlateItem {
  readonly foodId: string;
  readonly grams: number;
}

export const MAX_PLATE_ITEMS = 30;

export function collapseName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

/** Clave para comparar nombres de plato: la misma que usan los alimentos (sin mayúsculas ni tildes). */
export function savedPlateNameKey(name: string): string {
  return collapseName(name)
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

function itemsError(items: unknown): string | null {
  if (!Array.isArray(items) || items.length === 0) return 'agregá al menos un alimento';
  if (items.length > MAX_PLATE_ITEMS) return `un plato admite hasta ${MAX_PLATE_ITEMS} alimentos`;
  const seen = new Set<string>();
  for (const item of items) {
    if (!isRecord(item) || typeof item['foodId'] !== 'string' || item['foodId'].trim() === '') return 'cada alimento necesita su id';
    const grams = item['grams'];
    if (typeof grams !== 'number' || !Number.isFinite(grams) || grams <= 0 || grams > MAX_MEAL_GRAMS) {
      return `los gramos deben ser mayores a 0 y de hasta ${MAX_MEAL_GRAMS}`;
    }
    if (seen.has(item['foodId'])) return 'un alimento no puede repetirse en el plato';
    seen.add(item['foodId']);
  }
  return null;
}

/** Compartida por el guardado del plato y el respaldo. Revisa los valores sin cambiarlos. */
export function savedPlateValidationError(plate: unknown): string | null {
  if (!isRecord(plate)) return 'el plato no es válido';
  const { id, name, items, favorite, updatedAt } = plate;
  if (typeof id !== 'string' || id.trim() === '') return 'falta el id';
  if (typeof name !== 'string' || collapseName(name) === '') return 'poné un nombre';
  if (collapseName(name).length > MAX_PLATE_NAME_LENGTH) return `el nombre admite hasta ${MAX_PLATE_NAME_LENGTH} caracteres`;
  const problem = itemsError(items);
  if (problem !== null) return problem;
  if (favorite !== undefined && typeof favorite !== 'boolean') return 'el favorito tiene que ser verdadero o falso';
  if (typeof updatedAt !== 'number' || !Number.isFinite(updatedAt)) return 'la fecha de actualización no es válida';
  return null;
}
