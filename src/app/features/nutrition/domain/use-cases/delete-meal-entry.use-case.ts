import { Injectable, inject } from '@angular/core';
import { MealEntryRepository } from '../meal-entry.repository';

@Injectable()
export class DeleteMealEntryUseCase {
  private readonly repo = inject(MealEntryRepository);

  execute(id: string): Promise<void> {
    return this.repo.delete(id);
  }
}
