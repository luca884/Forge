import {
  InvalidNutritionProfileError,
  MissingWeightError,
  type ActivityLevel,
  type NutritionTargetsInput,
  type NutritionTargetsResult,
} from './nutrition-targets.model';

const ACTIVITY_FACTOR: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  high: 1.725,
  very_high: 1.9,
};

const KCAL_PER_KG_FAT = 7700;
const GAIN_SURPLUS_KCAL = 250;
const FAT_SHARE = 0.25;
const MIN_HEIGHT_CM = 100;
const MAX_HEIGHT_CM = 250;
const MIN_AGE = 10;
const MAX_AGE = 100;
const MIN_PROTEIN_PER_KG = 1.6;
const MAX_PROTEIN_PER_KG = 2.2;

/** Edad en años cumplidos a `today`; ambas YYYY-MM-DD ya validadas. */
function ageOn(birthDate: string, today: string): number {
  const [by, bm, bd] = birthDate.split('-').map(Number) as [number, number, number];
  const [ty, tm, td] = today.split('-').map(Number) as [number, number, number];
  return ty - by - (tm < bm || (tm === bm && td < bd) ? 1 : 0);
}

function isRealDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

function validate(input: NutritionTargetsInput): { weightKg: number; age: number } {
  const { weightKg, heightCm, birthDate, today, proteinPerKg } = input;
  if (weightKg === null || weightKg === undefined) throw new MissingWeightError();
  if (!Number.isFinite(weightKg) || weightKg <= 0)
    throw new InvalidNutritionProfileError('el peso no es válido');
  if (!Number.isFinite(heightCm) || heightCm < MIN_HEIGHT_CM || heightCm > MAX_HEIGHT_CM) {
    throw new InvalidNutritionProfileError('la altura debe estar entre 100 y 250 cm');
  }
  if (!isRealDate(birthDate) || !isRealDate(today)) {
    throw new InvalidNutritionProfileError('la fecha de nacimiento no es válida');
  }
  if (birthDate > today)
    throw new InvalidNutritionProfileError('la fecha de nacimiento es posterior a hoy');
  const age = ageOn(birthDate, today);
  if (age < MIN_AGE || age > MAX_AGE) {
    throw new InvalidNutritionProfileError('la edad debe estar entre 10 y 100 años');
  }
  if (
    !Number.isFinite(proteinPerKg) ||
    proteinPerKg < MIN_PROTEIN_PER_KG ||
    proteinPerKg > MAX_PROTEIN_PER_KG
  ) {
    throw new InvalidNutritionProfileError('la proteína debe estar entre 1,6 y 2,2 g/kg');
  }
  return { weightKg, age };
}

/**
 * Metas diarias a partir de los ajustes, el peso y la fecha. Redondeo: todo se calcula con decimales
 * y se redondea una sola vez al final, kcal y gramos al entero más cercano; así el reposo y el
 * mantenimiento no arrastran el error del redondeo anterior.
 */
export function calculateNutritionTargets(input: NutritionTargetsInput): NutritionTargetsResult {
  const { weightKg, age } = validate(input);
  const sexTerm = input.sex === 'male' ? 5 : -161;
  const resting = 10 * weightKg + 6.25 * input.heightCm - 5 * age + sexTerm;
  const maintenance = resting * ACTIVITY_FACTOR[input.activityLevel];

  const adjustment =
    input.goal === 'lose'
      ? -(weightKg * (input.losePacePct / 100) * KCAL_PER_KG_FAT) / 7
      : input.goal === 'gain'
        ? GAIN_SURPLUS_KCAL
        : 0;
  const kcal = maintenance + adjustment;
  const protein = input.proteinPerKg * weightKg;
  const fat = (FAT_SHARE * kcal) / 9;
  const carbs = Math.max(0, (kcal - protein * 4 - fat * 9) / 4);

  const calculated = {
    kcal: Math.round(kcal),
    proteinG: Math.round(protein),
    carbsG: Math.round(carbs),
    fatG: Math.round(fat),
  };
  return {
    restingKcal: Math.round(resting),
    maintenanceKcal: Math.round(maintenance),
    calculated,
    effective: { ...calculated, ...definedOnly(input.overrides) },
  };
}

function definedOnly<T extends object>(values: T | undefined): Partial<T> {
  return Object.fromEntries(
    Object.entries(values ?? {}).filter(([, v]) => v !== undefined),
  ) as Partial<T>;
}
