import {
  compositionReportValidationError,
  pickCompositionReport,
  type CompositionReportFields,
} from '@core/shared/domain/backup/composition-report-validation';
import { DomainError } from '@core/shared/domain/errors/domain-error';

export { COMPOSITION_MASSES, MAX_MASS_KG, MAX_SKINFOLDS_MM, type CompositionMass } from '@core/shared/domain/backup/composition-report-validation';

/**
 * Informe de composición corporal (ISAK, 5 masas de Kerr) cargado a mano. `id` es el día del informe
 * (AAAA-MM-DD): hay un informe por día y guardar otro el mismo día lo reemplaza.
 */
export type CompositionReport = CompositionReportFields;

export class InvalidCompositionReportInputError extends DomainError {
  constructor(reason: string) {
    super(`Informe de composición no válido: ${reason}`, 'InvalidCompositionReportInputError');
  }
}

/** Mover un informe a un día que ya tiene otro lo pisaría: se rechaza y no se escribe nada. */
export class CompositionReportDateTakenError extends DomainError {
  constructor(id: string) {
    const [year, month, day] = id.split('-');
    super(`Ya hay un informe del ${day}/${month}/${year}. Editá ese o borralo primero.`, 'CompositionReportDateTakenError');
  }
}

export function createCompositionReport(input: CompositionReport): CompositionReport {
  const error = compositionReportValidationError(input);
  if (error !== null) throw new InvalidCompositionReportInputError(error);
  return pickCompositionReport(input);
}
