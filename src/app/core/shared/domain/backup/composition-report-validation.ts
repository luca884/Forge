import { isDayId } from '../value-objects/day-id';
import { inRange } from './body-entry-validation';

/** Las cinco masas del fraccionamiento de Kerr, en el orden en que se muestran. Todas en kilogramos. */
export const COMPOSITION_MASSES = ['adiposeKg', 'muscleKg', 'boneKg', 'residualKg', 'skinKg'] as const;

export type CompositionMass = (typeof COMPOSITION_MASSES)[number];

export const MAX_MASS_KG = 300;
export const MAX_SKINFOLDS_MM = 600;

/** Lo que guarda un informe: `id` es el día del informe (AAAA-MM-DD), uno por día. */
export interface CompositionReportFields extends Readonly<Record<CompositionMass, number>> {
  readonly id: string;
  /** Suma de los seis pliegues, en milímetros; null cuando el informe no la trae. */
  readonly sumSixSkinfoldsMm: number | null;
  /** Milisegundos desde epoch de la última vez que se guardó. */
  readonly updatedAt: number;
}

type CompositionReportCandidate = Readonly<Partial<Record<keyof CompositionReportFields, unknown>>>;

/** Shared by manual entry and backup restore. Checks values without changing the row. */
export function compositionReportValidationError(input: CompositionReportCandidate): string | null {
  if (typeof input.id !== 'string' || !isDayId(input.id)) {
    return 'la fecha debe ser un día AAAA-MM-DD';
  }
  if (!Number.isFinite(input.updatedAt)) {
    return 'la fecha de actualización no es válida';
  }
  if (!COMPOSITION_MASSES.every((field) => inRange(input[field], MAX_MASS_KG))) {
    return `cada masa debe ser mayor a 0 y de hasta ${MAX_MASS_KG} kg`;
  }
  if (input.sumSixSkinfoldsMm !== null && !inRange(input.sumSixSkinfoldsMm, MAX_SKINFOLDS_MM)) {
    return `la suma de pliegues debe ser mayor a 0 y de hasta ${MAX_SKINFOLDS_MM} mm`;
  }
  return null;
}

/** Campo por campo: una propiedad de más nunca llega a la base ni al respaldo. Valida antes de llamarla. */
export function pickCompositionReport(input: CompositionReportFields): CompositionReportFields {
  return {
    id: input.id,
    adiposeKg: input.adiposeKg,
    muscleKg: input.muscleKg,
    boneKg: input.boneKg,
    residualKg: input.residualKg,
    skinKg: input.skinKg,
    sumSixSkinfoldsMm: input.sumSixSkinfoldsMm,
    updatedAt: input.updatedAt,
  };
}
