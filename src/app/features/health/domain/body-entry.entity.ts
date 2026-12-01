import { bodyEntryValidationError, type BodyMeasurement } from '@core/shared/domain/backup/body-entry-validation';
import { DomainError } from '@core/shared/domain/errors/domain-error';

export { BODY_MEASUREMENTS, MAX_MEASUREMENT_CM, MAX_WEIGHT_KG, type BodyMeasurement } from '@core/shared/domain/backup/body-entry-validation';

/**
 * Lo que el usuario cargó a mano un día. `id` es el día local (AAAA-MM-DD): hay un registro por día
 * y guardar otro el mismo día lo reemplaza. Cada valor es null cuando ese día no se cargó.
 */
export interface BodyEntry extends Readonly<Record<BodyMeasurement, number | null>> {
  readonly id: string;
  /** Siempre en kg; la pantalla lo muestra en la unidad del perfil. */
  readonly weightKg: number | null;
  /** Milisegundos desde epoch de la última vez que se guardó. */
  readonly updatedAt: number;
}

export class InvalidBodyEntryInputError extends DomainError {
  constructor(reason: string) {
    super(`Registro corporal no válido: ${reason}`, 'InvalidBodyEntryInputError');
  }
}

export function createBodyEntry(input: BodyEntry): BodyEntry {
  const error = bodyEntryValidationError(input);
  if (error !== null) throw new InvalidBodyEntryInputError(error);
  // Campo por campo: una propiedad de más en la entrada nunca llega a la base ni al respaldo.
  return {
    id: input.id,
    weightKg: input.weightKg,
    waistCm: input.waistCm,
    hipCm: input.hipCm,
    chestCm: input.chestCm,
    armCm: input.armCm,
    thighCm: input.thighCm,
    calfCm: input.calfCm,
    updatedAt: input.updatedAt,
  };
}
