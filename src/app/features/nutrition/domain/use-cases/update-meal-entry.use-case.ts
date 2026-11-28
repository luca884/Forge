import { Injectable, inject } from '@angular/core';
import { createMealEntry, type Meal, type MealEntry } from '../meal-entry.entity';
import { MealEntryNotFoundError, MealEntryRepository } from '../meal-entry.repository';

export interface MealEntryChange {
  readonly day: string;
  readonly meal: Meal;
  readonly grams: number;
}

@Injectable()
export class UpdateMealEntryUseCase {
  private readonly repo = inject(MealEntryRepository);

  /** Cambia día, momento y gramos; los valores del alimento quedan como se cargaron. */
  async execute(id: string, change: MealEntryChange): Promise<MealEntry> {
    const current = await this.repo.get(id);
    if (current === null) throw new MealEntryNotFoundError();
    const entry = createMealEntry({ ...current, ...change, updatedAt: Date.now() });
    await this.repo.save(entry);
    return entry;
  }
}
