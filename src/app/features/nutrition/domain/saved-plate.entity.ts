import { DomainError } from '@core/shared/domain/errors/domain-error';
import { collapseName, savedPlateNameKey, savedPlateValidationError, type PlateItem } from './saved-plate-validation';

export { MAX_PLATE_ITEMS, savedPlateNameKey, type PlateItem } from './saved-plate-validation';
export { MAX_PLATE_NAME_LENGTH } from './plate-group';

/**
 * Un plato guardado: alimentos del catálogo con sus gramos, para cargarlos juntos de una vez.
 * `nameKey` es el nombre sin mayúsculas, tildes ni espacios de más: dos platos no pueden tener el
 * mismo. `foodId` apunta al catálogo y puede ya no existir.
 * `favorite` es opcional y aditivo: una fila sin el campo es un plato que no es favorito.
 */
export interface SavedPlate {
  readonly id: string;
  readonly name: string;
  readonly nameKey: string;
  readonly items: readonly PlateItem[];
  /** Marcado con estrella por el usuario; ausente equivale a `false`. */
  readonly favorite?: boolean;
  /** Milisegundos desde epoch de la última vez que se guardó. */
  readonly updatedAt: number;
}

export type SavedPlateInput = Omit<SavedPlate, 'nameKey'>;

export class InvalidSavedPlateInputError extends DomainError {
  constructor(reason: string) {
    super(`Plato no válido: ${reason}`, 'InvalidSavedPlateInputError');
  }
}

export class DuplicateSavedPlateError extends DomainError {
  constructor() {
    super('Ya tenés un plato con ese nombre.', 'DuplicateSavedPlateError');
  }
}

/** Campo por campo: una propiedad de más nunca llega a la base ni al respaldo. Valida antes de llamarla. */
export function pickSavedPlate(input: SavedPlateInput): SavedPlate {
  const name = collapseName(input.name);
  return {
    id: input.id,
    name,
    nameKey: savedPlateNameKey(name),
    items: input.items.map(({ foodId, grams }) => ({ foodId, grams })),
    ...(input.favorite === undefined ? {} : { favorite: input.favorite }),
    updatedAt: input.updatedAt,
  };
}

export function createSavedPlate(input: SavedPlateInput): SavedPlate {
  const problem = savedPlateValidationError(input);
  if (problem !== null) throw new InvalidSavedPlateInputError(problem);
  return pickSavedPlate(input);
}
