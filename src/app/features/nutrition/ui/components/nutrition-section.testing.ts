import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ForgeDatabaseService } from '@core/db/forge-database.service';
import { DexieHealthDayRepository } from '@features/health/data/dexie-health-day.repository';
import { HealthDayRepository } from '@features/health/domain/health-day.repository';
import { addDays } from '@features/health/domain/health-trend';
import { localDayId } from '@features/health/domain/local-day';
import { GetHealthDayUseCase } from '@features/health/domain/use-cases/get-health-day.use-case';
import { DexieFoodRepository } from '../../data/dexie-food.repository';
import { DexieMealEntryRepository } from '../../data/dexie-meal-entry.repository';
import { createMealEntry, type MealEntry } from '../../domain/meal-entry.entity';
import { MealEntryRepository } from '../../domain/meal-entry.repository';
import { ListMealEntriesUseCase } from '../../domain/use-cases/list-meal-entries.use-case';
import nutritionRoutes from '../nutrition.routes';
import { openCatalog, rice } from '../pages/catalog.testing';
import { NutritionSectionComponent } from './nutrition-section.component';

export const today = localDayId(new Date());
export const yesterday = addDays(today, -1);
export const previousDay = 'Día anterior';
export const nextDay = 'Día siguiente';
export const openSection = () => openCatalog('/health');

export function setupSection(): void {
  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        DexieFoodRepository,
        { provide: MealEntryRepository, useClass: DexieMealEntryRepository },
        { provide: HealthDayRepository, useClass: DexieHealthDayRepository },
        GetHealthDayUseCase,
        ListMealEntriesUseCase,
        provideRouter([
          { path: 'health', component: NutritionSectionComponent },
          { path: 'nutrition', children: nutritionRoutes },
        ]),
      ],
    });
    await TestBed.inject(ForgeDatabaseService).open();
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    const db = TestBed.inject(ForgeDatabaseService);
    db.close();
    await db.delete();
  });
}

export function meals(): MealEntryRepository {
  return TestBed.inject(MealEntryRepository);
}

export async function seedMeal(change: Partial<MealEntry> = {}): Promise<void> {
  await meals().save(createMealEntry({
    ...rice, foodName: 'Arroz blanco cocido', meal: 'lunch', foodId: null, grams: 150, day: today, ...change,
  }));
}

export async function seedBurned(day: string, caloriesKcal: number | null): Promise<void> {
  await TestBed.inject(HealthDayRepository).saveMany([{
    id: day, caloriesKcal, steps: 100, distanceMeters: null, heartRate: null, oxygenSaturation: null, syncedAt: 1,
  }]);
}
