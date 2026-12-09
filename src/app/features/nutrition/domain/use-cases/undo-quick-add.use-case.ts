import { Injectable, inject } from '@angular/core';
import { MealEntryRepository } from '../meal-entry.repository';
import type { QuickAddResult } from '../quick/quick-add-result';
import { WaterEntryRepository } from '../water-entry.repository';

@Injectable()
export class UndoQuickAddUseCase {
  private readonly meals = inject(MealEntryRepository);
  private readonly water = inject(WaterEntryRepository);

  /**
   * Borra exactamente lo que creó el agregado rápido (las comidas juntas o el registro de agua).
   * Lo que ya no está se ignora, así que repetirlo no cambia nada más.
   */
  async execute(result: QuickAddResult): Promise<void> {
    if (result.kind === 'meals') await this.meals.deleteAll(result.entryIds);
    else await this.water.delete(result.entryId);
  }
}
