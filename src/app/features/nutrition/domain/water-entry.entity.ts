import { DomainError } from '@core/shared/domain/errors/domain-error';
import { isDayId } from '@core/shared/domain/value-objects/day-id';

/** Un registro de agua: lo tomado de una vez. Los del mismo `day` (AAAA-MM-DD local) se suman. */
export interface WaterEntry {
  readonly id: string;
  readonly day: string;
  /** Mililitros, entero mayor a 0. */
  readonly ml: number;
  /** Milisegundos desde epoch en que se registró. */
  readonly createdAt: number;
}

/** Más de dos litros de una vez es un error de carga, no un vaso. */
export const MAX_WATER_ML = 2000;

export class InvalidWaterEntryInputError extends DomainError {
  constructor(reason: string) {
    super(`Registro de agua no válido: ${reason}`, 'InvalidWaterEntryInputError');
  }
}

/** Compartida por el alta y el respaldo. Revisa los valores sin cambiarlos. */
export function waterEntryValidationError(entry: unknown): string | null {
  if (typeof entry !== 'object' || entry === null) return 'el registro no es válido';
  const { id, day, ml, createdAt } = entry as Record<string, unknown>;
  if (typeof id !== 'string' || id.trim() === '') return 'falta el id';
  if (typeof day !== 'string' || !isDayId(day)) return 'el día debe ser AAAA-MM-DD';
  if (typeof ml !== 'number' || !Number.isInteger(ml) || ml <= 0 || ml > MAX_WATER_ML) {
    return `los ml tienen que ser un entero mayor a 0 y de hasta ${MAX_WATER_ML}`;
  }
  if (typeof createdAt !== 'number' || !Number.isFinite(createdAt)) return 'la fecha de creación no es válida';
  return null;
}

/** Campo por campo: una propiedad de más nunca llega a la base ni al respaldo. Valida antes de llamarla. */
export function pickWaterEntry(input: WaterEntry): WaterEntry {
  return { id: input.id, day: input.day, ml: input.ml, createdAt: input.createdAt };
}

export function createWaterEntry(input: WaterEntry): WaterEntry {
  const problem = waterEntryValidationError(input);
  if (problem !== null) throw new InvalidWaterEntryInputError(problem);
  return pickWaterEntry(input);
}

export function totalWaterMl(entries: readonly WaterEntry[]): number {
  return entries.reduce((total, { ml }) => total + ml, 0);
}
