import { TestBed } from '@angular/core/testing';
import type { RouterTestingHarness } from '@angular/router/testing';
import { ForgeDatabaseService } from '@core/db/forge-database.service';
import { createFood } from '../../domain/food.entity';
import { createSavedPlate, type SavedPlate } from '../../domain/saved-plate.entity';
import { rice } from './catalog.testing';
import { view } from './catalog.testing';

export { setupCatalog as setupPlates } from './catalog.testing';

export const chicken = createFood({
  ...rice, id: 'pollo', name: 'Pollo', kcalPer100g: 165, proteinPer100g: 31, carbsPer100g: 0, fatPer100g: 3.6,
});
export const ricePlate = (change: Partial<SavedPlate> = {}): SavedPlate => createSavedPlate({
  id: 'p1', name: 'Arroz con pollo', items: [{ foodId: 'arroz', grams: 200 }, { foodId: 'pollo', grams: 150 }],
  updatedAt: 1, ...change,
});
/** 200 g de arroz + 150 g de pollo. */
export const ricePlateTotals = '507,5 kcal · P 51,9 g · C 56 g · G 6 g';

/** Los ids que genera el dominio (grupo y comidas) se numeran: la base real no admite ids repetidos. */
export function useSequentialIds(): void {
  let next = 0;
  beforeEach(() => {
    next = 0;
    jest.requireMock<{ generateUUID: () => string }>('@core/shared/utils/uuid').generateUUID = () => `u${++next}`;
  });
}

export async function seedPlates(...plates: SavedPlate[]): Promise<void> {
  await TestBed.inject(ForgeDatabaseService).savedPlates.bulkPut(plates);
}

export function storedPlates(): Promise<SavedPlate[]> {
  return TestBed.inject(ForgeDatabaseService).savedPlates.toArray();
}

export function text(harness: RouterTestingHarness): string {
  return view(harness).textContent?.replace(/\s+/g, ' ') ?? '';
}
