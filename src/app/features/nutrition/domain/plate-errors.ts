import { DomainError } from '@core/shared/domain/errors/domain-error';

export class SavedPlateNotFoundError extends DomainError {
  constructor() {
    super('No existe ese plato.', 'SavedPlateNotFoundError');
  }
}

/** Un ingrediente del plato ya no está en el catálogo (el plato solo guarda su id, no se lo puede nombrar). */
export class PlateFoodMissingError extends DomainError {
  constructor(plateName: string) {
    super(`Al plato «${plateName}» le falta un alimento que ya no está en el catálogo: editá el plato.`, 'PlateFoodMissingError');
  }
}

/** El alimento de una comida ya no está en el catálogo, así que no se puede armar un plato con ella. */
export class EntryFoodMissingError extends DomainError {
  constructor(foodName: string) {
    super(`«${foodName}» ya no está en el catálogo: no se puede guardar como plato.`, 'EntryFoodMissingError');
  }
}

export class InvalidPlateLogError extends DomainError {
  constructor(reason: string) {
    super(`No se puede registrar el plato: ${reason}`, 'InvalidPlateLogError');
  }
}
