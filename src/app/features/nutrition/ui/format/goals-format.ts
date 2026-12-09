import type { ActivityLevel, Goal, Sex } from '../../domain/nutrition-settings';

export const SEX_OPTIONS: readonly { value: Sex; label: string }[] = [
  { value: 'male', label: 'Hombre' },
  { value: 'female', label: 'Mujer' },
];

/** Los cinco niveles con el factor de actividad (S3.2) dicho en palabras. */
export const ACTIVITY_OPTIONS: readonly { value: ActivityLevel; label: string }[] = [
  { value: 'sedentary', label: 'Sedentario: casi no hacés ejercicio (×1,2)' },
  { value: 'light', label: 'Ligero: ejercicio 1 a 3 días por semana (×1,375)' },
  { value: 'moderate', label: 'Moderado: ejercicio 3 a 5 días por semana (×1,55)' },
  { value: 'high', label: 'Alto: ejercicio 6 a 7 días por semana (×1,725)' },
  { value: 'very_high', label: 'Muy alto: entrenás fuerte o tu trabajo es físico (×1,9)' },
];

export const GOAL_OPTIONS: readonly { value: Goal; label: string }[] = [
  { value: 'lose', label: 'Bajar de peso' },
  { value: 'maintain', label: 'Mantener' },
  { value: 'gain', label: 'Ganar peso' },
];

export const PACE_OPTIONS: readonly { value: string; label: string }[] = [
  { value: '0.5', label: '0,5 % por semana' },
  { value: '1', label: '1 % por semana' },
];

export const ESTIMATION_DISCLAIMER = 'Es una estimación; no reemplaza a un profesional de la salud.';
