import { DomainError } from '@core/shared/domain/errors/domain-error';
import {
  nutritionSettingsValidationError,
  type ACTIVITY_LEVELS,
  type GOALS,
  type LOSE_PACES,
  type SEXES,
} from './nutrition-settings-validation';

export type Sex = (typeof SEXES)[number];
export type ActivityLevel = (typeof ACTIVITY_LEVELS)[number];
export type Goal = (typeof GOALS)[number];
export type LosePacePct = (typeof LOSE_PACES)[number];

export const DEFAULT_PROTEIN_PER_KG = 1.8;

/**
 * Los datos con los que se calculan las metas diarias. Es un solo registro por instalación y vive
 * en nutrición, no en el perfil. `birthDate` es un día AAAA-MM-DD. `losePacePct` (% del peso por
 * semana) solo existe cuando el objetivo es bajar. Cada `*Override*` es una meta pisada a mano:
 * si el campo no existe, se usa la calculada.
 */
export interface NutritionSettings {
  readonly sex: Sex;
  readonly birthDate: string;
  readonly heightCm: number;
  readonly activityLevel: ActivityLevel;
  readonly goal: Goal;
  readonly losePacePct?: LosePacePct;
  readonly proteinPerKg: number;
  readonly kcalOverride?: number;
  readonly proteinOverrideG?: number;
  readonly carbsOverrideG?: number;
  readonly fatOverrideG?: number;
  /** Milisegundos desde epoch de la última vez que se guardó. */
  readonly updatedAt: number;
}

export type NutritionSettingsInput = Omit<NutritionSettings, 'proteinPerKg'> & { readonly proteinPerKg?: number };

export class InvalidNutritionSettingsError extends DomainError {
  constructor(reason: string) {
    super(`Ajustes nutricionales no válidos: ${reason}`, 'InvalidNutritionSettingsError');
  }
}

/** Solo copia lo que está: un pisado en `undefined` es un pisado ausente. */
const present = <K extends string, V>(key: K, value: V | undefined): Partial<Record<K, V>> =>
  (value === undefined ? {} : { [key]: value }) as Partial<Record<K, V>>;

export function createNutritionSettings(input: NutritionSettingsInput): NutritionSettings {
  // El ritmo solo cuenta al bajar: con otro objetivo se descarta en vez de guardarse.
  const losePacePct = input.goal === 'lose' ? input.losePacePct : undefined;
  const proteinPerKg = input.proteinPerKg ?? DEFAULT_PROTEIN_PER_KG;
  const reason = nutritionSettingsValidationError({ ...input, losePacePct, proteinPerKg });
  if (reason !== null) throw new InvalidNutritionSettingsError(reason);
  // Campo por campo: una propiedad de más en la entrada nunca llega a la base ni al respaldo.
  return {
    sex: input.sex,
    birthDate: input.birthDate,
    heightCm: input.heightCm,
    activityLevel: input.activityLevel,
    goal: input.goal,
    ...present('losePacePct', losePacePct),
    proteinPerKg,
    ...present('kcalOverride', input.kcalOverride),
    ...present('proteinOverrideG', input.proteinOverrideG),
    ...present('carbsOverrideG', input.carbsOverrideG),
    ...present('fatOverrideG', input.fatOverrideG),
    updatedAt: input.updatedAt,
  };
}
