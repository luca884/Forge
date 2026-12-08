import { Injectable, inject } from '@angular/core';
import { Exercise, Equipment, MuscleGroup, normalizeExerciseName } from '../exercise.entity';
import { ExerciseRepository } from '../exercise.repository';
import { WeightUnit, normalizePlateWeightKg } from '@core/shared/domain/weight-unit';
import { DuplicateExerciseNameError } from '../errors/duplicate-exercise-name.error';
import { ExerciseNameRequiredError } from '../errors/exercise-name-required.error';
import { ExerciseNotFoundError } from '../errors/exercise-not-found.error';

export interface EditCustomExerciseInput {
  id: string;
  name?: string;
  muscleGroup?: MuscleGroup;
  equipment?: Equipment;
  /** Only meaningful for weight-reps exercises. */
  weightUnit?: WeightUnit;
  /**
   * Kg per plate (S11). Leave the key out to keep the saved value; pass it as
   * undefined to clear it, so the default applies again.
   */
  plateWeightKg?: number;
}

@Injectable()
export class EditCustomExerciseUseCase {
  private readonly repo = inject(ExerciseRepository);

  async execute(input: EditCustomExerciseInput): Promise<void> {
    const existing = await this.repo.getById(input.id);

    if (!existing) {
      throw new ExerciseNotFoundError(input.id);
    }

    const { name } = input;
    if (name !== undefined) {
      const trimmedName = name.trim();

      if (trimmedName === '') {
        throw new ExerciseNameRequiredError();
      }

      const all = await this.repo.getAll();
      const duplicate = all.find(
        (e) => e.id !== input.id && normalizeExerciseName(e.name) === normalizeExerciseName(name),
      );
      if (duplicate) {
        throw new DuplicateExerciseNameError(trimmedName);
      }
    }

    const weightUnit = input.weightUnit ?? existing.weightUnit;
    const updated: Exercise = {
      ...existing,
      name: input.name !== undefined ? input.name.trim() : existing.name,
      muscleGroup: input.muscleGroup ?? existing.muscleGroup,
      equipment: input.equipment !== undefined ? input.equipment : existing.equipment,
      weightUnit,
      plateWeightKg: normalizePlateWeightKg(
        weightUnit,
        'plateWeightKg' in input ? input.plateWeightKg : existing.plateWeightKg,
      ),
      updatedAt: new Date(),
    };

    await this.repo.save(updated);
  }
}
