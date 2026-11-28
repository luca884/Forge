import { DomainError } from '@core/shared/domain/errors/domain-error';

/**
 * Un alimento del catálogo del usuario. Los valores son siempre cada 100 g; al comer se multiplican
 * por los gramos (ver `nutrientsOf`). `nameKey` es el nombre sin mayúsculas, tildes ni espacios de
 * más: dos alimentos no pueden tener el mismo.
 */
export interface Food {
  readonly id: string;
  readonly name: string;
  readonly nameKey: string;
  readonly kcalPer100g: number;
  readonly proteinPer100g: number;
  readonly carbsPer100g: number;
  readonly fatPer100g: number;
  /** Milisegundos desde epoch de la última vez que se guardó. */
  readonly updatedAt: number;
}

export type FoodInput = Omit<Food, 'nameKey'>;

export const MAX_FOOD_NAME_LENGTH = 80;
/** La grasa pura tiene unas 900 kcal cada 100 g: nada real pasa de ahí. */
export const MAX_KCAL_PER_100G = 900;
export const MAX_MACROS_PER_100G = 100;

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
  // Campo por campo: una propiedad de más en la entrada nunca llega a la base ni al respaldo.
  return {
    id: input.id,
    name,
    nameKey: foodNameKey(name),
    kcalPer100g: input.kcalPer100g,
    proteinPer100g: input.proteinPer100g,
    carbsPer100g: input.carbsPer100g,
    fatPer100g: input.fatPer100g,
    updatedAt: input.updatedAt,
  };
}
