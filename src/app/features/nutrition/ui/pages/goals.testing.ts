import { TestBed } from '@angular/core/testing';
import type { RouterTestingHarness } from '@angular/router/testing';
import { ForgeDatabaseService } from '@core/db/forge-database.service';
import { createBodyEntry } from '@features/health/domain/body-entry.entity';
import { localDayId } from '@features/health/domain/local-day';
import { renderCatalog, view } from './catalog.testing';

export { click, openCatalog, setupCatalog, view } from './catalog.testing';

export const goalsUrl = '/nutrition/goals';
// Hombre de 30 años (cumple el 1 de enero), 180 cm, moderado, mantener, 80 kg: 2759 kcal · P 144 g · C 373 g · G 77 g.
export const birthDate = `${new Date().getFullYear() - 30}-01-01`;

export async function seedWeight(weightKg: number): Promise<void> {
  const db = TestBed.inject(ForgeDatabaseService);
  await db.bodyEntries.put(createBodyEntry({
    id: localDayId(new Date()), weightKg, waistCm: null, hipCm: null, chestCm: null,
    armCm: null, thighCm: null, calfCm: null, updatedAt: 1,
  }));
}

export function storedSettings() {
  return TestBed.inject(ForgeDatabaseService).nutritionSettings.get('me');
}

/** El campo o lista cuyo rótulo (el primer texto de su label) es `label`. */
export function control(harness: RouterTestingHarness, label: string): HTMLInputElement | HTMLSelectElement {
  const found = Array.from(view(harness).querySelectorAll('label'))
    .find((el) => el.querySelector('span')?.textContent?.trim() === label)?.control;
  if (!(found instanceof HTMLInputElement || found instanceof HTMLSelectElement)) {
    throw new Error(`No hay un campo con etiqueta "${label}"`);
  }
  return found;
}

export function typeIn(harness: RouterTestingHarness, label: string, value: string): void {
  const input = control(harness, label);
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

export function choose(harness: RouterTestingHarness, label: string, value: string): void {
  const select = control(harness, label);
  select.value = value;
  select.dispatchEvent(new Event('change', { bubbles: true }));
}

export function fillProfile(harness: RouterTestingHarness): void {
  choose(harness, 'Sexo', 'male');
  typeIn(harness, 'Fecha de nacimiento', birthDate);
  typeIn(harness, 'Altura', '180');
  choose(harness, 'Nivel de actividad', 'moderate');
  harness.detectChanges();
}

export async function settle(harness: RouterTestingHarness): Promise<void> {
  await renderCatalog(harness);
}

export const text = (harness: RouterTestingHarness): string => view(harness).textContent?.replace(/\s+/g, ' ') ?? '';
