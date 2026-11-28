import { Injectable, inject } from '@angular/core';
import type { Food } from '../food.entity';
import { FoodRepository } from '../food.repository';

@Injectable()
export class ListFoodsUseCase {
  private readonly repo = inject(FoodRepository);

  /** Todo el catálogo, ordenado por nombre. */
  execute(): Promise<Food[]> {
    return this.repo.list();
  }
}
