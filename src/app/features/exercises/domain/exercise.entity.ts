import { TrackingType } from '@core/shared/domain/tracking-type';
import { WeightUnit } from '@core/shared/domain/weight-unit';

export type MuscleGroup =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'legs'
  | 'glutes'
  | 'core'
  | 'full-body';

export type Equipment =
  | 'barbell'
  | 'dumbbell'
  | 'machine'
  | 'cable'
  | 'bodyweight'
  | 'kettlebell'
  | 'band';

export interface Exercise {
  readonly id: string;
  readonly name: string;
  readonly muscleGroup: MuscleGroup;
  readonly equipment?: Equipment;
  readonly trackingType: TrackingType;
  /**
   * Unit used to log weight for this exercise.
   * 'kg'     → standard kilograms (default, backward-compat).
   * 'plates' → abstract machine-stack plates (integer, no kg conversion).
   * Only meaningful when trackingType === 'weight-reps'.
   */
  readonly weightUnit: WeightUnit;
  /**
   * Kilograms of one plate, only on 'plates' exercises (S11). Unset means
   * DEFAULT_PLATE_WEIGHT_KG. Used for volume and 1RM, never to display a set.
   */
  readonly plateWeightKg?: number;
  readonly isCustom: boolean;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export function normalizeExerciseName(name: string): string {
  return name.trim().toLowerCase();
}
