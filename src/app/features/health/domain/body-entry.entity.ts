import { DomainError } from '@core/shared/domain/errors/domain-error';
import { isDayId } from './health-day.entity';

/** Medidas con cinta, en el orden en que se muestran. Todas en centímetros. */
export const BODY_MEASUREMENTS = ['waistCm', 'hipCm', 'chestCm', 'armCm', 'thighCm', 'calfCm'] as const;

export type BodyMeasurement = (typeof BODY_MEASUREMENTS)[number];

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

export const MAX_WEIGHT_KG = 500;
export const MAX_MEASUREMENT_CM = 300;

export class InvalidBodyEntryInputError extends DomainError {
  constructor(reason: string) {
    super(`Registro corporal no válido: ${reason}`, 'InvalidBodyEntryInputError');
  }
}

function inRange(value: number, max: number): boolean {
  return Number.isFinite(value) && value > 0 && value <= max;
}

export function createBodyEntry(input: BodyEntry): BodyEntry {
  if (!isDayId(input.id)) {
    throw new InvalidBodyEntryInputError('el id debe ser un día AAAA-MM-DD');
  }
  if (!Number.isFinite(input.updatedAt)) {
    throw new InvalidBodyEntryInputError('la fecha de actualización no es válida');
  }
  const measurements = BODY_MEASUREMENTS.map((field) => input[field]);
  if (input.weightKg === null && measurements.every((value) => value === null)) {
    throw new InvalidBodyEntryInputError('cargá el peso o al menos una medida');
  }
  if (input.weightKg !== null && !inRange(input.weightKg, MAX_WEIGHT_KG)) {
    throw new InvalidBodyEntryInputError(`el peso debe ser mayor a 0 y de hasta ${MAX_WEIGHT_KG} kg`);
  }
  if (!measurements.every((value) => value === null || inRange(value, MAX_MEASUREMENT_CM))) {
    throw new InvalidBodyEntryInputError(`cada medida debe ser mayor a 0 y de hasta ${MAX_MEASUREMENT_CM} cm`);
  }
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
