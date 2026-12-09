import { TestBed } from '@angular/core/testing';
import { ForgeDatabaseService } from '@core/db/forge-database.service';
import type { NutritionSettings } from '../../domain/nutrition-settings';
import { birthDate } from '../pages/goals.testing';
import { view } from '../pages/catalog.testing';
import type { RouterTestingHarness } from '@angular/router/testing';

export { seedWeight } from '../pages/goals.testing';

// Hombre de 30 años, 180 cm, moderado, mantener, 80 kg: 2759 kcal · P 144 g · C 373 g · G 77 g.
export const settings: NutritionSettings = {
  sex: 'male', birthDate, heightCm: 180, activityLevel: 'moderate', goal: 'maintain', proteinPerKg: 1.8, updatedAt: 1,
};

export async function seedSettings(change: Partial<NutritionSettings> = {}): Promise<void> {
  await TestBed.inject(ForgeDatabaseService).nutritionSettings.put({ id: 'me', ...settings, ...change });
}

/** Una comida de 150 g que da 1500 kcal · P 150 g · C 42 g · G 15 g. */
export const heavyMeal = { grams: 150, kcalPer100g: 1000, proteinPer100g: 100, carbsPer100g: 28, fatPer100g: 10 };

const part = (card: Element, name: string): string =>
  card.querySelector(`[data-part="${name}"]`)?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

/** Cada tarjeta de metas (el anillo de calorías y un macro cada una) como [rótulo, consumido de meta, lo que falta o el exceso]. */
export function targetRows(page: RouterTestingHarness): string[][] {
  return [...view(page).querySelectorAll('fg-day-targets [data-metric]')]
    .map((card) => [part(card, 'label'), `${part(card, 'used')} ${part(card, 'goal')}`, part(card, 'balance')]);
}

export function targetsBlock(page: RouterTestingHarness): HTMLElement {
  return view(page).querySelector<HTMLElement>('fg-day-targets')!;
}
