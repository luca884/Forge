import { DomainError } from '@core/shared/domain/errors/domain-error';

export type Sex = 'male' | 'female';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'high' | 'very_high';
export type NutritionGoal = 'lose' | 'maintain' | 'gain';

/** Metas diarias: kcal y gramos de cada macro. Todo en enteros. */
export interface NutritionTargets {
  readonly kcal: number;
  readonly proteinG: number;
  readonly carbsG: number;
  readonly fatG: number;
}

/** Valores pisados a mano; los que faltan se toman de la meta calculada. */
export type NutritionTargetOverrides = Partial<NutritionTargets>;

export interface NutritionTargetsInput {
  readonly sex: Sex;
  /** YYYY-MM-DD */
  readonly birthDate: string;
  readonly heightCm: number;
  readonly activityLevel: ActivityLevel;
  readonly goal: NutritionGoal;
  /** Porcentaje del peso que se baja por semana; solo cuenta cuando el objetivo es bajar. */
  readonly losePacePct: 0.5 | 1;
  /** Gramos de proteína por kg de peso, entre 1,6 y 2,2. */
  readonly proteinPerKg: number;
  readonly overrides?: NutritionTargetOverrides;
  /** Último peso registrado; `null` o `undefined` si todavía no hay ninguno. */
  readonly weightKg: number | null | undefined;
  /** Fecha de referencia para la edad, YYYY-MM-DD. */
  readonly today: string;
}

export interface NutritionTargetsResult {
  /** Gasto en reposo (Mifflin-St Jeor). */
  readonly restingKcal: number;
  /** Reposo × factor de actividad. */
  readonly maintenanceKcal: number;
  readonly calculated: NutritionTargets;
  /** La calculada con cada valor pisado a mano ya aplicado. */
  readonly effective: NutritionTargets;
}

export class MissingWeightError extends DomainError {
  constructor() {
    super('Registrá tu peso para calcular las metas.', 'MissingWeightError');
  }
}

export class InvalidNutritionProfileError extends DomainError {
  constructor(reason: string) {
    super(`Datos no válidos para calcular las metas: ${reason}`, 'InvalidNutritionProfileError');
  }
}
