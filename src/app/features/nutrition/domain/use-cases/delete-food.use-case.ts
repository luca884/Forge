import { Injectable, inject } from '@angular/core';
import { FoodRepository } from '../food.repository';

@Injectable()
export class DeleteFoodUseCase {
  private readonly repo = inject(FoodRepository);

  /** Saca el alimento del catálogo; las comidas ya registradas no cambian. */
  execute(id: string): Promise<void> {
    return this.repo.delete(id);
  }
}
