import { DomainError } from '@core/shared/domain/errors/domain-error';
import { isGtin, normalizeGtin } from './food-barcode';
import { MAX_MEAL_GRAMS } from './meal-entry.entity';

/**
 * Un alimento del catálogo del usuario. Los valores son siempre cada 100 g; al comer se multiplican
 * por los gramos (ver `nutrientsOf`). `nameKey` es el nombre sin mayúsculas, tildes ni espacios de
 * más: dos alimentos no pueden tener el mismo.
 *
 * `gtin`, `servingGrams` y `servingLabel` son lo que dice el envase y son opcionales: un alimento
 * cargado a mano puede no tener ninguno. Faltan de verdad (el campo no existe), nunca vacíos ni en
 * cero.
 *
 * `favorite` es opcional y aditivo: una fila sin el campo es un alimento que no es favorito y no
 * se reescribe para agregarlo.
 */
export interface Food {
  readonly id: string;
  readonly name: string;
  readonly nameKey: string;
  readonly kcalPer100g: number;
  readonly proteinPer100g: number;
  readonly carbsPer100g: number;
  readonly fatPer100g: number;
  /** Código de barras del envase, solo dígitos y con su dígito verificador. Único entre alimentos. */
  readonly gtin?: string;
  /** Gramos de la porción que declara el envase ("30 g"). */
  readonly servingGrams?: number;
  /** Medida casera tal como la escribe el envase ("2 galletitas"), texto libre. */
  readonly servingLabel?: string;
  /** Marcado con estrella por el usuario; ausente equivale a `false`. */
  readonly favorite?: boolean;
  /** Milisegundos desde epoch de la última vez que se guardó. */
  readonly updatedAt: number;
}

export type FoodInput = Omit<Food, 'nameKey'>;

export const MAX_FOOD_NAME_LENGTH = 80;
/** La grasa pura tiene unas 900 kcal cada 100 g: nada real pasa de ahí. */
export const MAX_KCAL_PER_100G = 900;
export const MAX_MACROS_PER_100G = 100;
export const MAX_SERVING_LABEL_LENGTH = 40;

export class InvalidFoodInputError extends DomainError {
  constructor(reason: string) {
    super(`Alimento no válido: ${reason}`, 'InvalidFoodInputError');
  }
}

export class DuplicateFoodError extends DomainError {
  constructor() {
    super('Ya tenés un alimento con ese nombre.', 'DuplicateFoodError');
  }
}

/** Dos alimentos con el mismo código de barras harían que el código no encuentre uno solo. */
export class DuplicateFoodBarcodeError extends DomainError {
  constructor() {
    super('Ya tenés un alimento con ese código de barras.', 'DuplicateFoodBarcodeError');
  }
}

function collapse(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

/** Clave para comparar nombres: "Ñoquis" y "noquis  " son el mismo alimento. */
export function foodNameKey(name: string): string {
  return collapse(name)
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

function isValue(value: number): boolean {
  return Number.isFinite(value) && value >= 0;
}

/** `undefined` cuando el envase no lo dice o el campo quedó vacío: sin centinelas. */
function readGtin(raw: unknown): string | undefined {
  if (raw === undefined) return undefined;
  if (typeof raw !== 'string') throw new InvalidFoodInputError('el código de barras no es válido');
  const gtin = normalizeGtin(raw);
  if (!isGtin(gtin)) throw new InvalidFoodInputError('el código de barras no es válido');
  return gtin;
}

function readServingGrams(raw: number | undefined): number | undefined {
  if (raw === undefined) return undefined;
  if (!Number.isFinite(raw) || raw <= 0 || raw > MAX_MEAL_GRAMS) {
    throw new InvalidFoodInputError(`los gramos de la porción tienen que ser mayores a 0 y hasta ${MAX_MEAL_GRAMS}`);
  }
  return raw;
}

/** Texto libre tal como lo escribe el envase; vacío cuenta como no dicho. */
function readServingLabel(raw: string | undefined): string | undefined {
  if (raw === undefined) return undefined;
  const label = collapse(raw);
  if (label === '') return undefined;
  if (label.length > MAX_SERVING_LABEL_LENGTH) {
    throw new InvalidFoodInputError(`la medida casera admite hasta ${MAX_SERVING_LABEL_LENGTH} caracteres`);
  }
  return label;
}

/** `undefined` cuando el pedido no lo nombra: el campo solo existe si alguien lo marcó. */
function readFavorite(raw: unknown): boolean | undefined {
  if (raw === undefined) return undefined;
  if (typeof raw !== 'boolean') throw new InvalidFoodInputError('el favorito tiene que ser verdadero o falso');
  return raw;
}

export function createFood(input: FoodInput): Food {
  if (input.id.trim() === '') throw new InvalidFoodInputError('falta el id');
  const name = collapse(input.name);
  if (name === '') throw new InvalidFoodInputError('poné un nombre');
  if (name.length > MAX_FOOD_NAME_LENGTH) {
    throw new InvalidFoodInputError(`el nombre admite hasta ${MAX_FOOD_NAME_LENGTH} caracteres`);
  }
  const values = [input.kcalPer100g, input.proteinPer100g, input.carbsPer100g, input.fatPer100g];
  if (!values.every(isValue)) throw new InvalidFoodInputError('los valores no pueden ser negativos ni vacíos');
  if (input.kcalPer100g > MAX_KCAL_PER_100G) {
    throw new InvalidFoodInputError(`las calorías no pueden pasar de ${MAX_KCAL_PER_100G} cada 100 g`);
  }
  if (input.proteinPer100g + input.carbsPer100g + input.fatPer100g > MAX_MACROS_PER_100G) {
    throw new InvalidFoodInputError(
      `proteína, carbohidratos y grasas no pueden sumar más de ${MAX_MACROS_PER_100G} g cada 100 g`,
    );
  }
  if (!Number.isFinite(input.updatedAt)) throw new InvalidFoodInputError('la fecha de actualización no es válida');
  const gtin = readGtin(input.gtin);
  const servingGrams = readServingGrams(input.servingGrams);
  const servingLabel = readServingLabel(input.servingLabel);
  const favorite = readFavorite(input.favorite);
  if (servingLabel !== undefined && servingGrams === undefined) {
    throw new InvalidFoodInputError('la medida casera necesita los gramos de la porción');
  }
  // Campo por campo: una propiedad de más en la entrada nunca llega a la base ni al respaldo.
  return {
    id: input.id,
    name,
    nameKey: foodNameKey(name),
    kcalPer100g: input.kcalPer100g,
    proteinPer100g: input.proteinPer100g,
    carbsPer100g: input.carbsPer100g,
    fatPer100g: input.fatPer100g,
    // Los opcionales del envase solo existen cuando el envase los dice.
    ...(gtin === undefined ? {} : { gtin }),
    ...(servingGrams === undefined ? {} : { servingGrams }),
    ...(servingLabel === undefined ? {} : { servingLabel }),
    ...(favorite === undefined ? {} : { favorite }),
    updatedAt: input.updatedAt,
  };
}
