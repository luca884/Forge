import { Injectable, inject } from '@angular/core';
import { FoodRepository } from '../food.repository';
import { MealEntryNotFoundError, MealEntryRepository } from '../meal-entry.repository';
import { EntryFoodMissingError } from '../plate-errors';
import type { PlateItem, SavedPlate } from '../saved-plate.entity';
import { SaveSavedPlateUseCase } from './save-saved-plate.use-case';

export interface SavePlateFromEntriesInput {
  readonly name: string;
  /** Las comidas que arman el plato (las de un grupo, o las que se eligieron). */
  readonly entryIds: readonly string[];
}

@Injectable()
export class SavePlateFromEntriesUseCase {
  private readonly meals = inject(MealEntryRepository);
  private readonly foods = inject(FoodRepository);
  private readonly savePlate = inject(SaveSavedPlateUseCase);

  /** Arma un plato con los alimentos y gramos de esas comidas; el mismo alimento suma sus gramos y se redondea una sola vez al final. */
  async execute({ name, entryIds }: SavePlateFromEntriesInput): Promise<SavedPlate> {
    const grams = new Map<string, number>();
    for (const id of entryIds) {
      const entry = await this.meals.get(id);
      if (entry === null) throw new MealEntryNotFoundError();
      if (entry.foodId === null || (await this.foods.get(entry.foodId)) === null) throw new EntryFoodMissingError(entry.foodName);
      grams.set(entry.foodId, (grams.get(entry.foodId) ?? 0) + entry.grams);
    }
    const items: PlateItem[] = [...grams].map(([foodId, total]) => ({ foodId, grams: Math.round(total * 100) / 100 }));
    return this.savePlate.execute({ name, items });
  }
}
