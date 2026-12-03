import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { ForgeDatabaseService } from '@core/db/forge-database.service';
import { routes } from '../../../../app.routes';
import { DexieFoodRepository } from '../../data/dexie-food.repository';
import { createFood, type FoodInput } from '../../domain/food.entity';

jest.mock('@core/shared/utils/uuid', () => ({ generateUUID: () => 'nuevo' }));

export const rice: FoodInput = {
  id: 'arroz',
  name: 'Arroz',
  kcalPer100g: 130,
  proteinPer100g: 2.7,
  carbsPer100g: 28,
  fatPer100g: 0.3,
  updatedAt: 1,
};
export const riceSummary = '130 kcal · P 2,7 g · C 28 g · G 0,3 g cada 100 g';

@Component({ selector: 'fg-test-health', standalone: true, template: '<h1>Salud</h1>' })
class TestHealthPage {}

export function setupCatalog(): void {
  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        DexieFoodRepository,
        provideRouter([...routes.filter(({ path }) => path === 'nutrition'), { path: 'health', component: TestHealthPage }]),
      ],
    });
    await TestBed.inject(ForgeDatabaseService).open();
  });

  afterEach(async () => {
    const db = TestBed.inject(ForgeDatabaseService);
    db.close();
    await db.delete();
  });
}

export async function seedCatalog(...foods: FoodInput[]): Promise<void> {
  const repository = TestBed.inject(DexieFoodRepository);
  for (const food of foods) await repository.save(createFood(food));
}

export async function openCatalog(url: string): Promise<RouterTestingHarness> {
  const harness = await RouterTestingHarness.create(url);
  await renderCatalog(harness);
  return harness;
}

export async function renderCatalog(harness: RouterTestingHarness): Promise<void> {
  // fake-indexeddb schedules work outside Zone; wait for the visible page to finish that work.
  const deadline = Date.now() + 1000;
  do {
    harness.detectChanges();
    await harness.fixture.whenStable();
    harness.detectChanges();
    if (!view(harness).querySelector('[aria-busy="true"]')) return;
    await new Promise<void>((resolve) => setTimeout(resolve));
  } while (Date.now() < deadline);
  throw new Error(`El catálogo sigue ocupado en ${currentUrl()}`);
}

export function currentUrl(): string {
  return TestBed.inject(Router).url;
}

export function view(harness: RouterTestingHarness): HTMLElement {
  const element = harness.routeNativeElement;
  if (!element) throw new Error('No hay una pantalla activa');
  return element;
}

export function field(harness: RouterTestingHarness, label: string): HTMLInputElement {
  const input = Array.from(view(harness).querySelectorAll('label'))
    .find((el) => el.textContent?.trim() === label)?.control;
  if (!(input instanceof HTMLInputElement)) throw new Error(`No hay un campo con etiqueta "${label}"`);
  return input;
}

export function typeIn(harness: RouterTestingHarness, label: string, value: string): void {
  const input = field(harness, label);
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

export async function searchBarcode(harness: RouterTestingHarness): Promise<void> {
  field(harness, 'Código de barras').dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
  );
  await renderCatalog(harness);
}

export async function click(harness: RouterTestingHarness, name: string): Promise<void> {
  const control = Array.from(view(harness).querySelectorAll<HTMLAnchorElement | HTMLButtonElement>('button, a'))
    .find((el) => (el.getAttribute('aria-label') ?? el.textContent?.trim()) === name);
  if (!control) throw new Error(`No hay un control con texto "${name}"`);
  control.click();
  await renderCatalog(harness);
}

export function rows(harness: RouterTestingHarness): string[] {
  return Array.from(view(harness).querySelectorAll('li a'), (row) => row.textContent?.replace(/\s+/g, ' ').trim() ?? '');
}
