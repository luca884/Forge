import { Injectable, inject } from '@angular/core';
import { generateUUID } from '@core/shared/utils/uuid';
import { DuplicateFoodError, createFood, foodNameKey, type Food, type FoodInput } from '../food.entity';
import { FoodRepository } from '../food.repository';

/** Lo que carga el usuario: sin `id` es un alimento nuevo; la hora de guardado la pone el caso de uso. */
export type SaveFoodInput = Omit<FoodInput, 'id' | 'updatedAt'> & { readonly id?: string };

@Injectable()
export class SaveFoodUseCase {
  private readonly repo = inject(FoodRepository);

  /** Valida y guarda el alimento. Dos alimentos no pueden tener el mismo nombre (sin mayúsculas ni tildes). */
  async execute(input: SaveFoodInput): Promise<Food> {
    const food = createFood({ ...input, id: input.id ?? generateUUID(), updatedAt: Date.now() });
    const sameName = await this.repo.findByNameKey(foodNameKey(food.name));
    if (sameName !== null && sameName.id !== food.id) throw new DuplicateFoodError();
    await this.repo.save(food);
    return food;
  }
}
