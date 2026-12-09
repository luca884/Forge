import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { NavigationEnd, Router } from '@angular/router';
import { UpNavigationService } from '@shell/navigation/up-navigation.service';
import { filter, firstValueFrom } from 'rxjs';
import { click, currentUrl, field, openCatalog, renderCatalog, rows, typeIn, view } from '../pages/catalog.testing';
import { enterFood } from '../pages/meal-form.testing';
import { leafText } from './nutrition-section.quick.testing';
import { meals, nextDay, openSection, previousDay, seedBurned, seedMeal, setupSection, today, yesterday } from './nutrition-section.testing';

const riceRow = 'Arroz blanco cocido · 150 g · 195 kcal';
const empty = 'Todavía no cargaste comidas este día.';
const loadError = 'No se pudieron cargar las comidas.';
const burned = 'Calorías quemadas (Health Connect)';

function dayButton(el: HTMLElement, label: string): HTMLButtonElement {
  return el.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
}

function metric(el: HTMLElement, label: string): string | undefined {
  return [...el.querySelectorAll('dt')].find((dt) => dt.textContent?.trim() === label)?.nextElementSibling?.textContent?.trim();
}

const consumed = (el: HTMLElement) => el.querySelector('fg-day-targets p.font-mono')?.textContent;

describe('Comidas', () => {
  setupSection();

  it('shows the totals, independent calories burned, and the five moments in MEALS order with their count and subtotal', async () => {
    await seedMeal({ id: 'snack', meal: 'snack', foodName: 'Granola', grams: 200, kcalPer100g: 477.5 });
    await seedMeal();
    await seedMeal({ id: 'breakfast', meal: 'breakfast', foodName: 'Yogur', grams: 100, kcalPer100g: 100 });
    await seedMeal({ id: 'old', day: yesterday, foodName: 'Otra comida' });
    await seedBurned(today, 2210);
    const page = await openSection();
    const el = view(page);
    expect(el.querySelector('h2')?.textContent).toBe('Comidas');
    // Embebida en Salud no trae header propio ni botón «Volver» (lo pone la página que la aloja).
    expect(el.querySelector('fg-page-header')).toBeNull();
    expect(el.querySelector('button[aria-label="Volver"]')).toBeNull();
    expect(consumed(el)).toBe('1.250 kcal · P 12,2 g · C 126 g · G 1,4 g');
    expect(metric(el, burned)).toBe('2.210 kcal');
    expect([...el.querySelectorAll('article h3 button')].map(leafText)).toEqual([
      'Desayuno 1 ítem 100 kcal', 'Almuerzo 1 ítem 195 kcal', 'Merienda Sin comidas 0 kcal', 'Cena Sin comidas 0 kcal', 'Snack 1 ítem 955 kcal',
    ]);
    expect(rows(page)).toEqual(['Yogur · 100 g · 100 kcal', riceRow, 'Granola · 200 g · 955 kcal']);
    expect(el.textContent).not.toContain(empty);
  });

  it('starts today, stops at today, and loads the selected day including the empty state', async () => {
    await seedMeal();
    await seedBurned(yesterday, null);
    const page = await openSection();
    const el = view(page);
    expect(el.textContent).toContain('Hoy');
    expect(metric(el, burned)).toBe('—');
    expect(dayButton(el, nextDay).disabled).toBe(true);
    await click(page, nextDay);
    expect(el.textContent).toContain('Hoy');
    expect(rows(page)).toEqual([riceRow]);
    await click(page, previousDay);
    expect(el.textContent).toContain('Ayer');
    expect(el.textContent).toContain(empty);
    expect(consumed(el)).toBe('0 kcal · P 0 g · C 0 g · G 0 g');
    expect(metric(el, burned)).toBe('—');
    expect(rows(page)).toEqual([]);
    expect(dayButton(el, nextDay).disabled).toBe(false);
    await click(page, nextDay);
    expect(el.textContent).toContain('Hoy');
    expect(rows(page)).toEqual([riceRow]);
    expect(dayButton(el, nextDay).disabled).toBe(true);
  });

  it.each([
    { origin: '/health', day: today, query: '' },
    { origin: '/health', day: yesterday, query: `?day=${yesterday}` },
    { origin: '/nutrition', day: today, query: '' },
    { origin: '/nutrition', day: yesterday, query: `?day=${yesterday}` },
  ])('uses the same day query for Editar and Agregar from $origin on $day', async ({ origin, day, query }) => {
    await seedMeal({ day });
    const page = await openCatalog(origin);
    const openDay = async () => {
      await click(page, previousDay);
      if (day === today) await click(page, nextDay);
      expect(currentUrl()).toBe(origin === '/nutrition' ? `${origin}${query}` : origin);
    };

    await openDay();
    await click(page, riceRow);
    expect(currentUrl()).toBe(`/nutrition/meals/arroz/edit${query}`);
    expect(field(page, 'Día').value).toBe(day);

    await page.navigateByUrl(origin);
    await renderCatalog(page);
    await openDay();
    await click(page, 'Agregar comida');
    expect(currentUrl()).toBe(`/nutrition/meals/new${query}`);
    expect(field(page, 'Día').value).toBe(day);
  });

  it('opens the meal editor and reloads the updated row on returning', async () => {
    await seedMeal();
    const page = await openSection();
    await click(page, riceRow);
    expect(currentUrl()).toBe('/nutrition/meals/arroz/edit');
    expect(view(page).textContent).toContain('Editar comida');
    typeIn(page, 'Gramos', '100');
    await click(page, 'Guardar');
    expect(currentUrl()).toBe('/nutrition');
    expect(rows(page)).toEqual(['Arroz blanco cocido · 100 g · 130 kcal']);
  });

  it('opens a new meal for the selected day, and links to the food catalog', async () => {
    const page = await openSection();
    await click(page, previousDay);
    await click(page, 'Agregar comida');
    expect(currentUrl()).toBe(`/nutrition/meals/new?day=${yesterday}`);
    expect(field(page, 'Día').value).toBe(yesterday);
    await page.navigateByUrl('/health');
    await click(page, 'Mis alimentos');
    expect(currentUrl()).toBe('/nutrition/foods');
    expect(view(page).textContent).toContain('Alimentos');
  });

  it('shows the saved meal on the selected day and does not reopen the form on browser Back', async () => {
    const router = TestBed.inject(Router);
    TestBed.inject(UpNavigationService);
    router.setUpLocationChangeListener();
    const afterNavigation = () => firstValueFrom(router.events.pipe(filter((event) => event instanceof NavigationEnd)));
    const page = await openSection();
    await page.navigateByUrl('/nutrition');
    await renderCatalog(page);
    await click(page, previousDay);
    expect(currentUrl()).toBe(`/nutrition?day=${yesterday}`);
    await click(page, 'Agregar comida');
    expect(field(page, 'Día').value).toBe(yesterday);
    await enterFood(page, 'Pollo');
    typeIn(page, 'Gramos', '100');

    const saved = afterNavigation();
    await click(page, 'Guardar');
    expect((await saved).urlAfterRedirects).toBe(`/nutrition?day=${yesterday}`);
    await renderCatalog(page);
    expect(rows(page)).toEqual(['Pollo · 100 g · 165 kcal']);

    const back = afterNavigation();
    TestBed.inject(Location).back();
    expect((await back).urlAfterRedirects).toBe('/health');
    expect(currentUrl()).toBe('/health');
  });

  it('shows a load error as an alert rather than an empty day', async () => {
    jest.spyOn(meals(), 'listRange').mockImplementationOnce(() => new Promise((_, reject) => setTimeout(() => reject(new Error('db')))));
    const page = await openSection();
    expect(view(page).querySelector('[role="alert"]')?.textContent?.trim()).toBe(loadError);
    expect(view(page).textContent).not.toContain(empty);
    expect(rows(page)).toEqual([]);
  });

  it.each([false, true])('discards a late load of the previous day (failed: %s)', async (fails) => {
    await seedMeal();
    await seedMeal({ id: 'old', day: yesterday, foodName: 'Otra comida' });
    const repo = meals();
    const list = repo.listRange.bind(repo);
    let release = () => {};
    const gate = new Promise<void>((resolve) => { release = resolve; });
    const request = jest.spyOn(repo, 'listRange').mockImplementation(async (from, to) => {
      if (from === yesterday) {
        await gate;
        if (fails) throw new Error('db');
      }
      return list(from, to);
    });
    const page = await openSection();
    dayButton(view(page), previousDay).click();
    page.detectChanges();
    expect(view(page).textContent).toContain('Ayer');
    const pending: ReturnType<typeof list> = request.mock.results.at(-1)!.value;
    await click(page, nextDay);
    release();
    await pending.catch(() => undefined);
    await renderCatalog(page);
    expect(view(page).textContent).toContain('Hoy');
    expect(rows(page)).toEqual([riceRow]);
    expect(view(page).querySelector('[role="alert"]')).toBeNull();
  });
});
