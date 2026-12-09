import type { Routes } from '@angular/router';
import { DexieFoodRepository } from '../data/dexie-food.repository';
import { DexieBodyEntryRepository } from '@features/health/data/dexie-body-entry.repository';
import { BodyEntryRepository } from '@features/health/domain/body-entry.repository';
import { ListBodyEntriesUseCase } from '@features/health/domain/use-cases/list-body-entries.use-case';
import { DexieMealEntryRepository } from '../data/dexie-meal-entry.repository';
import { DexieSavedPlateRepository } from '../data/dexie-saved-plate.repository';
import { DexieWaterEntryRepository } from '../data/dexie-water-entry.repository';
import { DexieNutritionSettingsRepository } from '../data/dexie-nutrition-settings.repository';
import { HealthLatestWeightSource } from '../data/health-latest-weight.source';
import { LatestWeightSource } from '../domain/daily-targets-weight.source';
import { NutritionSettingsRepository } from '../domain/nutrition-settings.repository';
import { GetDailyTargetsUseCase } from '../domain/use-cases/get-daily-targets.use-case';
import { GetLatestWeightUseCase } from '../domain/use-cases/get-latest-weight.use-case';
import { GetNutritionSettingsUseCase } from '../domain/use-cases/get-nutrition-settings.use-case';
import { SaveNutritionSettingsUseCase } from '../domain/use-cases/save-nutrition-settings.use-case';
import { OpenFoodFactsProductLookup } from '../data/open-food-facts.product-lookup';
import { FoodRepository } from '../domain/food.repository';
import { MealEntryRepository } from '../domain/meal-entry.repository';
import { ProductLookupSource } from '../domain/product-lookup';
import { SavedPlateRepository } from '../domain/saved-plate.repository';
import { DeleteFoodUseCase } from '../domain/use-cases/delete-food.use-case';
import { DeleteMealEntryUseCase } from '../domain/use-cases/delete-meal-entry.use-case';
import { DeleteSavedPlateUseCase } from '../domain/use-cases/delete-saved-plate.use-case';
import { GetMealEntryUseCase } from '../domain/use-cases/get-meal-entry.use-case';
import { GetSavedPlateUseCase } from '../domain/use-cases/get-saved-plate.use-case';
import { ListFoodsUseCase } from '../domain/use-cases/list-foods.use-case';
import { ListMealEntriesUseCase } from '../domain/use-cases/list-meal-entries.use-case';
import { ListSavedPlatesUseCase } from '../domain/use-cases/list-saved-plates.use-case';
import { LogMealUseCase } from '../domain/use-cases/log-meal.use-case';
import { LogPlateUseCase } from '../domain/use-cases/log-plate.use-case';
import { LookupFoodByBarcodeUseCase } from '../domain/use-cases/lookup-food-by-barcode.use-case';
import { SaveFoodUseCase } from '../domain/use-cases/save-food.use-case';
import { SavePlateFromEntriesUseCase } from '../domain/use-cases/save-plate-from-entries.use-case';
import { SaveSavedPlateUseCase } from '../domain/use-cases/save-saved-plate.use-case';
import { UpdateMealEntryUseCase } from '../domain/use-cases/update-meal-entry.use-case';
import { AddWaterEntryUseCase } from '../domain/use-cases/add-water-entry.use-case';
import { ListWaterEntriesUseCase } from '../domain/use-cases/list-water-entries.use-case';
import { QuickAddFoodUseCase } from '../domain/use-cases/quick-add-food.use-case';
import { QuickAddPlateUseCase } from '../domain/use-cases/quick-add-plate.use-case';
import { QuickAddWaterUseCase } from '../domain/use-cases/quick-add-water.use-case';
import { SetFoodFavoriteUseCase } from '../domain/use-cases/set-food-favorite.use-case';
import { SetSavedPlateFavoriteUseCase } from '../domain/use-cases/set-saved-plate-favorite.use-case';
import { UndoQuickAddUseCase } from '../domain/use-cases/undo-quick-add.use-case';
import { WaterEntryRepository } from '../domain/water-entry.repository';

export const mealEntryReadProviders = [
  { provide: MealEntryRepository, useClass: DexieMealEntryRepository },
  ListMealEntriesUseCase,
];

/**
 * Metas diarias: ajustes guardados + último peso. El peso se lee del registro corporal de Salud;
 * sus proveedores se declaran acá (no se importan de health.routes, que ya importa este archivo).
 */
export const dailyTargetsReadProviders = [
  { provide: NutritionSettingsRepository, useClass: DexieNutritionSettingsRepository },
  GetNutritionSettingsUseCase,
  { provide: BodyEntryRepository, useClass: DexieBodyEntryRepository },
  ListBodyEntriesUseCase,
  { provide: LatestWeightSource, useClass: HealthLatestWeightSource },
  GetLatestWeightUseCase,
  GetDailyTargetsUseCase,
];

export const waterReadProviders = [
  { provide: WaterEntryRepository, useClass: DexieWaterEntryRepository },
  ListWaterEntriesUseCase,
];

/** Agregar rápido (y sus favoritos) con todo lo que necesita: sirve igual en Comidas y en Salud. */
export const quickAddProviders = [
  { provide: FoodRepository, useClass: DexieFoodRepository },
  { provide: SavedPlateRepository, useClass: DexieSavedPlateRepository },
  ...mealEntryReadProviders,
  ...waterReadProviders,
  ListFoodsUseCase,
  ListSavedPlatesUseCase,
  LogMealUseCase,
  LogPlateUseCase,
  AddWaterEntryUseCase,
  QuickAddFoodUseCase,
  QuickAddPlateUseCase,
  QuickAddWaterUseCase,
  UndoQuickAddUseCase,
  SetFoodFavoriteUseCase,
  SetSavedPlateFavoriteUseCase,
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
      ...dailyTargetsReadProviders,
      SaveNutritionSettingsUseCase,
      LogMealUseCase,
      UpdateMealEntryUseCase,
      DeleteMealEntryUseCase,
      GetMealEntryUseCase,
      // Búsqueda del producto por el código del envase: el catálogo local primero y el proveedor después.
      { provide: ProductLookupSource, useClass: OpenFoodFactsProductLookup },
      LookupFoodByBarcodeUseCase,
      { provide: SavedPlateRepository, useClass: DexieSavedPlateRepository },
      ListSavedPlatesUseCase,
      GetSavedPlateUseCase,
      SaveSavedPlateUseCase,
      DeleteSavedPlateUseCase,
      LogPlateUseCase,
      SavePlateFromEntriesUseCase,
      SetFoodFavoriteUseCase,
      SetSavedPlateFavoriteUseCase,
    ],
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./pages/nutrition-day.page').then((m) => m.NutritionDayPage),
      },
      {
        path: 'goals',
        loadComponent: () => import('./pages/goals.page').then((m) => m.GoalsPage),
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
        path: 'plates',
        loadComponent: () => import('./pages/plates.page').then((m) => m.PlatesPage),
      },
      {
        path: 'plates/new',
        loadComponent: () => import('./pages/plate-form.page').then((m) => m.PlateFormPage),
      },
      {
        path: 'plates/:id/edit',
        loadComponent: () => import('./pages/plate-form.page').then((m) => m.PlateFormPage),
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
