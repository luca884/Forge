import type { Routes } from '@angular/router';
import { DexieFoodRepository } from '../data/dexie-food.repository';
import { FoodRepository } from '../domain/food.repository';
import { DeleteFoodUseCase } from '../domain/use-cases/delete-food.use-case';
import { ListFoodsUseCase } from '../domain/use-cases/list-foods.use-case';
import { SaveFoodUseCase } from '../domain/use-cases/save-food.use-case';

export default [
  {
    path: '',
    providers: [
      { provide: FoodRepository, useClass: DexieFoodRepository },
      SaveFoodUseCase,
      ListFoodsUseCase,
      DeleteFoodUseCase,
    ],
    children: [
      {
        path: 'foods',
        loadComponent: () => import('./pages/foods.page').then((m) => m.FoodsPage),
      },
      {
        path: 'foods/new',
        loadComponent: () => import('./pages/food-form.page').then((m) => m.FoodFormPage),
      },
      {
        path: 'foods/:id/edit',
        loadComponent: () => import('./pages/food-form.page').then((m) => m.FoodFormPage),
      },
    ],
  },
] satisfies Routes;
