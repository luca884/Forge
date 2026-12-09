import { isDayId } from '../value-objects/day-id';

/** Medidas con cinta, en el orden en que se muestran. Todas en centímetros. */
export const BODY_MEASUREMENTS = ['waistCm', 'hipCm', 'chestCm', 'armCm', 'thighCm', 'calfCm'] as const;

export type BodyMeasurement = (typeof BODY_MEASUREMENTS)[number];

export const MAX_WEIGHT_KG = 500;
export const MAX_MEASUREMENT_CM = 300;

interface BodyEntryCandidate extends Readonly<Partial<Record<BodyMeasurement, unknown>>> {
  readonly id?: unknown;
  readonly weightKg?: unknown;
  readonly updatedAt?: unknown;
}

/** Shared by manual entry and backup restore. Checks values without changing the row. */
export function bodyEntryValidationError(input: BodyEntryCandidate): string | null {
  if (typeof input.id !== 'string' || !isDayId(input.id)) {
    return 'el id debe ser un día AAAA-MM-DD';
  }
  if (!Number.isFinite(input.updatedAt)) {
    return 'la fecha de actualización no es válida';
  }
  const measurements = BODY_MEASUREMENTS.map((field) => input[field]);
  if (input.weightKg === null && measurements.every((value) => value === null)) {
    return 'cargá el peso o al menos una medida';
  }
  if (input.weightKg !== null && !inRange(input.weightKg, MAX_WEIGHT_KG)) {
    return `el peso debe ser mayor a 0 y de hasta ${MAX_WEIGHT_KG} kg`;
  }
  if (!measurements.every((value) => value === null || inRange(value, MAX_MEASUREMENT_CM))) {
    return `cada medida debe ser mayor a 0 y de hasta ${MAX_MEASUREMENT_CM} cm`;
  }
  return null;
}

export function inRange(value: unknown, max: number): boolean {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= max;
}
