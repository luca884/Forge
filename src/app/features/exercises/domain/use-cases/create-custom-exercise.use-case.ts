import { Injectable, inject } from '@angular/core';
import { Exercise, Equipment, MuscleGroup, normalizeExerciseName } from '../exercise.entity';
import { ExerciseRepository } from '../exercise.repository';
import { TrackingType } from '@core/shared/domain/tracking-type';
import { WeightUnit, normalizePlateWeightKg } from '@core/shared/domain/weight-unit';
import { DuplicateExerciseNameError } from '../errors/duplicate-exercise-name.error';
import { ExerciseNameRequiredError } from '../errors/exercise-name-required.error';
import { generateUUID } from '@core/shared/utils/uuid';

export interface CreateCustomExerciseInput {
  name: string;
  muscleGroup: MuscleGroup;
  trackingType: TrackingType;
  equipment?: Equipment;
  /** Defaults to 'kg' when omitted. Only meaningful for weight-reps exercises. */
  weightUnit?: WeightUnit;
  /** Kg per plate; only kept on plates exercises. Empty means the default (S11). */
  plateWeightKg?: number;
}

@Injectable()
export class CreateCustomExerciseUseCase {
  private readonly repo = inject(ExerciseRepository);

  async execute(input: CreateCustomExerciseInput): Promise<Exercise> {
    const trimmedName = input.name.trim();

    if (trimmedName === '') {
      throw new ExerciseNameRequiredError();
    }

    const existing = await this.repo.getAll();
    const duplicate = existing.find(
      (e) => normalizeExerciseName(e.name) === normalizeExerciseName(input.name),
    );
    if (duplicate) {
      throw new DuplicateExerciseNameError(trimmedName);
    }

    const now = new Date();
    const weightUnit = input.weightUnit ?? 'kg';
    const exercise: Exercise = {
      id: generateUUID(),
      name: trimmedName,
      muscleGroup: input.muscleGroup,
      trackingType: input.trackingType,
      equipment: input.equipment,
      weightUnit,
      plateWeightKg: normalizePlateWeightKg(weightUnit, input.plateWeightKg),
      isCustom: true,
      createdAt: now,
      updatedAt: now,
    };

    await this.repo.save(exercise);
    return exercise;
  }
}
