import { Injectable, inject } from '@angular/core';
import type { MealEntry } from '../meal-entry.entity';
import { MealEntryRepository } from '../meal-entry.repository';

@Injectable()
export class GetMealEntryUseCase {
  private readonly repo = inject(MealEntryRepository);

  execute(id: string): Promise<MealEntry | null> {
    return this.repo.get(id);
  }
}
