import type { Routes } from '@angular/router';
import { DexieFoodRepository } from '../data/dexie-food.repository';
import { DexieMealEntryRepository } from '../data/dexie-meal-entry.repository';
import { OpenFoodFactsProductLookup } from '../data/open-food-facts.product-lookup';
import { FoodRepository } from '../domain/food.repository';
import { MealEntryRepository } from '../domain/meal-entry.repository';
import { ProductLookupSource } from '../domain/product-lookup';
import { DeleteFoodUseCase } from '../domain/use-cases/delete-food.use-case';
import { DeleteMealEntryUseCase } from '../domain/use-cases/delete-meal-entry.use-case';
import { GetMealEntryUseCase } from '../domain/use-cases/get-meal-entry.use-case';
import { ListFoodsUseCase } from '../domain/use-cases/list-foods.use-case';
import { ListMealEntriesUseCase } from '../domain/use-cases/list-meal-entries.use-case';
import { LogMealUseCase } from '../domain/use-cases/log-meal.use-case';
import { LookupFoodByBarcodeUseCase } from '../domain/use-cases/lookup-food-by-barcode.use-case';
import { SaveFoodUseCase } from '../domain/use-cases/save-food.use-case';
import { UpdateMealEntryUseCase } from '../domain/use-cases/update-meal-entry.use-case';

export const mealEntryReadProviders = [
  { provide: MealEntryRepository, useClass: DexieMealEntryRepository },
  ListMealEntriesUseCase,
];

export default [
  {
    path: '',
    providers: [
      { provide: FoodRepository, useClass: DexieFoodRepository },
      SaveFoodUseCase,
      ListFoodsUseCase,
      DeleteFoodUseCase,
      ...mealEntryReadProviders,
      LogMealUseCase,
      UpdateMealEntryUseCase,
      DeleteMealEntryUseCase,
      GetMealEntryUseCase,
      // Búsqueda del producto por el código del envase: el catálogo local primero y el proveedor después.
      { provide: ProductLookupSource, useClass: OpenFoodFactsProductLookup },
      LookupFoodByBarcodeUseCase,
    ],
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./pages/nutrition-day.page').then((m) => m.NutritionDayPage),
      },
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
      {
        path: 'meals/new',
        loadComponent: () => import('./pages/meal-form.page').then((m) => m.MealFormPage),
      },
      {
        path: 'meals/:id/edit',
        loadComponent: () => import('./pages/meal-form.page').then((m) => m.MealFormPage),
      },
    ],
  },
] satisfies Routes;
