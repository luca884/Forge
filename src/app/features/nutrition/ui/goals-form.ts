import { FormControl, FormGroup } from '@angular/forms';
import {
  type ActivityLevel, type Goal, type LosePacePct, type NutritionSettings, type Sex,
} from '../domain/nutrition-settings';
import { calculateNutritionTargets } from '../domain/targets/calculate-nutrition-targets';
import {
  InvalidNutritionProfileError, type NutritionTargets,
} from '../domain/targets/nutrition-targets.model';
import type { SaveNutritionSettingsInput } from '../domain/use-cases/save-nutrition-settings.use-case';
import { formatDecimal, parseDecimal } from './format/food-format';

export function createGoalsForm() {
  const text = (initial = '') => new FormControl(initial, { nonNullable: true });
  return new FormGroup({
    sex: text(), birthDate: text(), heightCm: text(), activityLevel: text(), goal: text('maintain'),
    losePacePct: text('0.5'), proteinPerKg: text('1,8'),
    // Vacío = usar la calculada.
    kcalOverride: text(), proteinOverrideG: text(), carbsOverrideG: text(), fatOverrideG: text(),
  });
}

export type GoalsForm = ReturnType<typeof createGoalsForm>;
export type GoalsFormValue = ReturnType<GoalsForm['getRawValue']>;

const optionalText = (value: number | undefined): string => (value === undefined ? '' : formatDecimal(value));
const optionalNumber = (text: string): number | undefined => (text.trim() === '' ? undefined : parseDecimal(text));

export function formValueOf(s: NutritionSettings): GoalsFormValue {
  return {
    sex: s.sex, birthDate: s.birthDate, heightCm: formatDecimal(s.heightCm), activityLevel: s.activityLevel,
    goal: s.goal, losePacePct: String(s.losePacePct ?? 0.5), proteinPerKg: formatDecimal(s.proteinPerKg),
    kcalOverride: optionalText(s.kcalOverride), proteinOverrideG: optionalText(s.proteinOverrideG),
    carbsOverrideG: optionalText(s.carbsOverrideG), fatOverrideG: optionalText(s.fatOverrideG),
  };
}

/** Lo escrito tal cual: el dominio valida y devuelve el motivo si algo no sirve. */
export function settingsInputOf(v: GoalsFormValue): SaveNutritionSettingsInput {
  return {
    sex: v.sex as Sex, birthDate: v.birthDate, heightCm: parseDecimal(v.heightCm),
    activityLevel: v.activityLevel as ActivityLevel, goal: v.goal as Goal,
    losePacePct: Number(v.losePacePct) as LosePacePct, proteinPerKg: parseDecimal(v.proteinPerKg),
    kcalOverride: optionalNumber(v.kcalOverride), proteinOverrideG: optionalNumber(v.proteinOverrideG),
    carbsOverrideG: optionalNumber(v.carbsOverrideG), fatOverrideG: optionalNumber(v.fatOverrideG),
  };
}

export type TargetsPreview =
  | { readonly kind: 'incomplete' }
  | { readonly kind: 'invalid'; readonly message: string }
  | {
      readonly kind: 'ready';
      readonly restingKcal: number;
      readonly maintenanceKcal: number;
      readonly calculated: NutritionTargets;
    };

/** Las metas calculadas con lo escrito hasta ahora, sin pisar nada y sin guardar. */
export function previewTargets(v: GoalsFormValue, weightKg: number, today: string): TargetsPreview {
  if ([v.sex, v.birthDate, v.heightCm, v.activityLevel].some((text) => text === '')) return { kind: 'incomplete' };
  try {
    const { sex, birthDate, heightCm, activityLevel, goal, losePacePct, proteinPerKg } = settingsInputOf(v);
    const { restingKcal, maintenanceKcal, calculated } = calculateNutritionTargets({
      sex, birthDate, heightCm, activityLevel, goal, losePacePct: losePacePct ?? 0.5, proteinPerKg: proteinPerKg ?? NaN,
      weightKg, today,
    });
    return { kind: 'ready', restingKcal, maintenanceKcal, calculated };
  } catch (error) {
    if (error instanceof InvalidNutritionProfileError) return { kind: 'invalid', message: error.message };
    throw error;
  }
}
