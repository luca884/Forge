import { TestBed } from '@angular/core/testing';
import type { RouterTestingHarness } from '@angular/router/testing';
import { ForgeDatabaseService } from '@core/db/forge-database.service';
import { ToastService, type Toast } from '@core/shared/ui';
import { renderCatalog, view } from '../pages/catalog.testing';
export { seedSettings, seedWeight } from './day-targets.testing';

/** Espera, dejando correr la base, a que la pantalla muestre lo esperado. */
export async function until(page: RouterTestingHarness, check: () => boolean): Promise<void> {
  const deadline = Date.now() + 1500;
  for (;;) {
    await renderCatalog(page);
    if (check()) return;
    if (Date.now() > deadline) throw new Error('La pantalla no llegó al estado esperado');
    await new Promise<void>((resolve) => setTimeout(resolve, 5));
  }
}

export const db = () => TestBed.inject(ForgeDatabaseService);
export const buttonByLabel = (page: RouterTestingHarness, label: string) =>
  [...view(page).querySelectorAll<HTMLButtonElement>('button')].find((b) => b.getAttribute('aria-label') === label);
export const text = (page: RouterTestingHarness) => view(page).textContent?.replace(/\s+/g, ' ') ?? '';
export const toasts = (): readonly Toast[] => TestBed.inject(ToastService).toasts();
export const lastToast = (): Toast => toasts().at(-1)!;

/** Lo que el aviso hace al tocar «Deshacer»: corre su acción y espera a que la pantalla lo refleje. */
export async function pressUndo(page: RouterTestingHarness, done: () => boolean): Promise<void> {
  const action = lastToast().action;
  expect(action?.label).toBe('Deshacer');
  action!.handler();
  await until(page, done);
}

export const moment = (page: RouterTestingHarness, meal: string) => ({
  header: view(page).querySelector<HTMLButtonElement>(`#meal-toggle-${meal}`)!,
  panel: view(page).querySelector<HTMLElement>(`#meal-panel-${meal}`)!,
  card: view(page).querySelector<HTMLElement>(`#meal-toggle-${meal}`)!.closest('article')!,
});
/** El texto de un encabezado plegable: nombre, cantidad y subtotal, separados por un espacio. */
export const leafText = (button: Element): string =>
  [...button.querySelectorAll('span')].filter((span) => span.children.length === 0).map((span) => span.textContent?.trim()).join(' ');
export const headerText = (page: RouterTestingHarness, meal: string) => leafText(moment(page, meal).header);
