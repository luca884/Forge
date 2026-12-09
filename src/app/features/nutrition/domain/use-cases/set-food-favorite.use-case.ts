import { Injectable, inject } from '@angular/core';
import { FoodNotFoundError, FoodRepository } from '../food.repository';

@Injectable()
export class SetFoodFavoriteUseCase {
  private readonly repo = inject(FoodRepository);

  /** Marca o desmarca el alimento como favorito sin tocar ningún otro campo. */
  async execute(id: string, favorite: boolean): Promise<void> {
    if (!(await this.repo.setFavorite(id, favorite))) throw new FoodNotFoundError();
  }
}
