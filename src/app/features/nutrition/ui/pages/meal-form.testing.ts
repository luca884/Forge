import { TestBed } from '@angular/core/testing';
import type { RouterTestingHarness } from '@angular/router/testing';
import { DexieFoodRepository } from '../../data/dexie-food.repository';
import { DexieMealEntryRepository } from '../../data/dexie-meal-entry.repository';
import type { MealEntry } from '../../domain/meal-entry.entity';
import { installDialogTestMethods } from '../components/food-sheet.testing';
import { click, renderCatalog, rice, typeIn, view } from './catalog.testing';

export { setupCatalog as setupMealForm } from './catalog.testing';

export const newMealUrl = '/nutrition/meals/new';
export const editMealUrl = '/nutrition/meals/m1/edit';
export const editDay = '2025-11-27';
export const riceMeal: MealEntry = {
  id: 'm1', foodId: rice.id, foodName: rice.name, day: '2025-11-28', meal: 'lunch', grams: 50,
  kcalPer100g: rice.kcalPer100g, proteinPer100g: rice.proteinPer100g,
  carbsPer100g: rice.carbsPer100g, fatPer100g: rice.fatPer100g, updatedAt: 1,
};

export function moment(harness: RouterTestingHarness): HTMLSelectElement {
  return view(harness).querySelector<HTMLSelectElement>('select')!;
}

export function setMoment(harness: RouterTestingHarness, value: string): void {
  const select = moment(harness);
  select.value = value;
  select.dispatchEvent(new Event('change', { bubbles: true }));
}

export function foodCatalog(): DexieFoodRepository {
  return TestBed.inject(DexieFoodRepository);
}

export function mealStorage(): DexieMealEntryRepository {
  return TestBed.runInInjectionContext(() => new DexieMealEntryRepository());
}

export function savedMeals(): Promise<MealEntry[]> {
  return mealStorage().listRange('0001-01-01', '9999-12-31');
}

export async function openFoodPicker(harness: RouterTestingHarness): Promise<void> {
  installDialogTestMethods();
  const opener = view(harness).querySelector<HTMLButtonElement>('fg-food-picker button[aria-haspopup="dialog"]');
  if (!opener) throw new Error('No hay un botón para elegir alimento');
  opener.click();
  await renderCatalog(harness);
}

export async function chooseFood(harness: RouterTestingHarness, name: string): Promise<void> {
  await openFoodPicker(harness);
  const tile = [...view(harness).querySelectorAll<HTMLButtonElement>('dialog[open] li button')]
    .find((button) => button.querySelector('strong')?.textContent?.trim() === name);
  if (!tile) throw new Error(`No hay un alimento con nombre "${name}"`);
  tile.click();
  await renderCatalog(harness);
}

export async function enterFood(harness: RouterTestingHarness, name: string, kcal = '165'): Promise<void> {
  await openFoodPicker(harness);
  await click(harness, 'No lo encuentro: cargar alimento nuevo');
  typeIn(harness, 'Nombre', name);
  typeIn(harness, 'Calorías (kcal)', kcal);
  typeIn(harness, 'Proteína (g)', '31');
  typeIn(harness, 'Carbohidratos (g)', '0');
  typeIn(harness, 'Grasas (g)', '3,6');
}

export function alertText(harness: RouterTestingHarness): string | undefined {
  return view(harness).querySelector('[role="alert"]')?.textContent?.trim();
}
