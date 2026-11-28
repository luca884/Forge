import { Injectable, inject } from '@angular/core';
import type { MealEntry } from '../meal-entry.entity';
import { MealEntryRepository } from '../meal-entry.repository';

@Injectable()
export class ListMealEntriesUseCase {
  private readonly repo = inject(MealEntryRepository);

  /** Comidas entre `fromDay` y `toDay` (días AAAA-MM-DD, incluidos). */
  execute(fromDay: string, toDay: string): Promise<MealEntry[]> {
    return this.repo.listRange(fromDay, toDay);
  }
}
