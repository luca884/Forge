import { isDayId } from '@core/shared/domain/value-objects/day-id';

export const SEXES = ['male', 'female'] as const;
export const ACTIVITY_LEVELS = ['sedentary', 'light', 'moderate', 'high', 'very_high'] as const;
export const GOALS = ['lose', 'maintain', 'gain'] as const;
export const LOSE_PACES = [0.5, 1] as const;

/** Clave del único registro de ajustes: la usan la base y el respaldo. */
export const NUTRITION_SETTINGS_ID = 'me';

export const MIN_HEIGHT_CM = 100;
export const MAX_HEIGHT_CM = 250;
export const MIN_PROTEIN_PER_KG = 1.6;
export const MAX_PROTEIN_PER_KG = 2.2;
export const MAX_KCAL_OVERRIDE = 10000;
export const MAX_GRAMS_OVERRIDE = 1000;
const OLDEST_BIRTH_DATE = '1900-01-01';

/** Los campos pisados a mano, con el texto con que se nombra cada uno al rechazarlo. */
const GRAM_OVERRIDES = [
  ['proteinOverrideG', 'proteína'],
  ['carbsOverrideG', 'carbohidratos'],
  ['fatOverrideG', 'grasa'],
] as const;

const isOneOf = <T extends readonly unknown[]>(list: T, value: unknown): value is T[number] => list.includes(value);
const isNumberIn = (value: unknown, min: number, max: number): boolean =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;

/**
 * Compartido por el alta de ajustes y la restauración del respaldo: revisa los valores sin cambiar
 * la fila. Un pisado ausente (o `undefined`) significa "usar el calculado"; `null` no es válido.
 * Devuelve el motivo en español, o `null` si todo está bien.
 */
export function nutritionSettingsValidationError(input: Readonly<Record<string, unknown>>): string | null {
  if (!isOneOf(SEXES, input['sex'])) return 'el sexo debe ser hombre o mujer';
  const birthDate = input['birthDate'];
  if (typeof birthDate !== 'string' || !isDayId(birthDate) || birthDate < OLDEST_BIRTH_DATE) {
    return 'la fecha de nacimiento debe ser un día AAAA-MM-DD desde 1900';
  }
  if (!isNumberIn(input['heightCm'], MIN_HEIGHT_CM, MAX_HEIGHT_CM)) {
    return `la altura debe estar entre ${MIN_HEIGHT_CM} y ${MAX_HEIGHT_CM} cm`;
  }
  if (!isOneOf(ACTIVITY_LEVELS, input['activityLevel'])) return 'el nivel de actividad no es válido';
  if (!isOneOf(GOALS, input['goal'])) return 'el objetivo debe ser bajar, mantener o ganar';
  const pace = input['losePacePct'];
  if (input['goal'] === 'lose' ? !isOneOf(LOSE_PACES, pace) : pace !== undefined) {
    return 'el ritmo para bajar debe ser 0,5 % o 1 % por semana, y solo se carga al bajar';
  }
  if (!isNumberIn(input['proteinPerKg'], MIN_PROTEIN_PER_KG, MAX_PROTEIN_PER_KG)) {
    return 'la proteína debe estar entre 1,6 y 2,2 g por kg';
  }
  const kcal = input['kcalOverride'];
  if (kcal !== undefined && !isNumberIn(kcal, Number.MIN_VALUE, MAX_KCAL_OVERRIDE)) {
    return `las calorías pisadas deben ser mayores a 0 y de hasta ${MAX_KCAL_OVERRIDE}`;
  }
  for (const [field, label] of GRAM_OVERRIDES) {
    const grams = input[field];
    if (grams !== undefined && !isNumberIn(grams, 0, MAX_GRAMS_OVERRIDE)) {
      return `los gramos de ${label} pisados deben estar entre 0 y ${MAX_GRAMS_OVERRIDE}`;
    }
  }
  if (!Number.isFinite(input['updatedAt'])) return 'la fecha de actualización no es válida';
  return null;
}
