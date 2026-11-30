import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/db-reset';

async function boot(page: Page): Promise<void> {
  // Navigate first: Angular opens the database before anything else touches it.
  await page.goto('/');
  await page.waitForLoadState('networkidle');
}

async function createFood(page: Page, name: string, values: [string, string, string, string]): Promise<void> {
  await page.goto('/nutrition/foods/new');
  await page.getByLabel('Nombre').fill(name);
  await page.getByLabel('Calorías (kcal)').fill(values[0]);
  await page.getByLabel('Proteína (g)').fill(values[1]);
  await page.getByLabel('Carbohidratos (g)').fill(values[2]);
  await page.getByLabel('Grasas (g)').fill(values[3]);
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page).toHaveURL(/\/nutrition\/foods$/);
}

async function exportBackup(page: Page): Promise<{
  version: number;
  data: { foods: Record<string, unknown>[]; mealEntries: Record<string, unknown>[] };
}> {
  await page.goto('/profile');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exportar respaldo (JSON)' }).click(),
  ]);
  return JSON.parse(await readFile((await download.path())!, 'utf-8'));
}

const meals = (page: Page) => page.locator('fg-nutrition-section');

test.describe('J27 — Comidas por gramos', () => {
  test('J27.1 — carga un alimento y registra 50 g desde Salud con el cálculo por gramos', async ({ page }) => {
    await boot(page);
    await page.goto('/nutrition/foods');
    await expect(page.getByText('Todavía no cargaste alimentos.')).toBeVisible();

    await createFood(page, 'Arroz blanco cocido', ['130', '2,7', '28', '0,3']);
    await expect(page.getByText('Arroz blanco cocido')).toBeVisible();
    await expect(page.getByText('130 kcal · P 2,7 g · C 28 g · G 0,3 g cada 100 g')).toBeVisible();

    await page.goto('/health');
    await expect(meals(page).getByText('Todavía no cargaste comidas este día.')).toBeVisible();
    await meals(page).getByRole('button', { name: 'Agregar comida' }).click();
    await expect(page).toHaveURL(/\/nutrition\/meals\/new\?day=\d{4}-\d{2}-\d{2}$/);

    await page.getByLabel('Buscar alimentos').fill('ARROZ');
    await page.getByRole('button', { name: 'Arroz blanco cocido' }).click();
    await page.getByLabel('Momento').selectOption({ label: 'Almuerzo' });
    await page.getByLabel('Gramos').fill('50');
    await expect(page.getByText('Aporta: 65 kcal · P 1,4 g · C 14 g · G 0,2 g')).toBeVisible();
    await page.getByRole('button', { name: 'Guardar' }).click();

    await expect(page).toHaveURL(/\/health$/);
    await expect(meals(page).getByText('Almuerzo')).toBeVisible();
    await expect(meals(page).getByText('Arroz blanco cocido · 50 g · 65 kcal')).toBeVisible();
    await expect(meals(page).getByText('65 kcal · P 1,4 g · C 14 g · G 0,2 g', { exact: true })).toBeVisible();
  });

  test('J27.2 — si el alimento no está lo carga ahí mismo, y un nombre repetido no registra nada', async ({ page }) => {
    await boot(page);
    await page.goto('/nutrition/meals/new');
    await page.getByRole('button', { name: 'No lo encuentro: cargar alimento nuevo' }).click();
    await page.getByLabel('Nombre').fill('Pollo');
    await page.getByLabel('Calorías (kcal)').fill('165');
    await page.getByLabel('Proteína (g)').fill('31');
    await page.getByLabel('Carbohidratos (g)').fill('0');
    await page.getByLabel('Grasas (g)').fill('3,6');
    await page.getByLabel('Gramos').fill('100');
    await expect(page.getByText('Aporta: 165 kcal · P 31 g · C 0 g · G 3,6 g')).toBeVisible();
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page).toHaveURL(/\/health$/);
    await expect(meals(page).getByText('Pollo · 100 g · 165 kcal')).toBeVisible();

    await page.goto('/nutrition/meals/new');
    await page.getByRole('button', { name: 'No lo encuentro: cargar alimento nuevo' }).click();
    await page.getByLabel('Nombre').fill('  pOLLO ');
    await page.getByLabel('Calorías (kcal)').fill('100');
    await page.getByLabel('Proteína (g)').fill('10');
    await page.getByLabel('Carbohidratos (g)').fill('0');
    await page.getByLabel('Grasas (g)').fill('1');
    await page.getByLabel('Gramos').fill('50');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByRole('alert')).toHaveText('Ya tenés un alimento con ese nombre.');
    await expect(page).toHaveURL(/\/nutrition\/meals\/new$/);

    const backup = await exportBackup(page);
    expect(backup.data.foods).toHaveLength(1);
    expect(backup.data.mealEntries).toHaveLength(1);
  });

  test('J27.3 — corregir un alimento no cambia las comidas ya cargadas, y todo viaja en el respaldo (versión 6)', async ({ page }) => {
    await boot(page);
    await createFood(page, 'Arroz', ['130', '2,7', '28', '0,3']);
    await page.goto('/nutrition/meals/new');
    await page.getByRole('button', { name: 'Arroz', exact: true }).click();
    await page.getByLabel('Gramos').fill('100');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(meals(page).getByText('Arroz · 100 g · 130 kcal')).toBeVisible();

    await page.goto('/nutrition/foods');
    await page.getByText('Arroz', { exact: true }).click();
    await page.getByLabel('Calorías (kcal)').fill('200');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('200 kcal · P 2,7 g · C 28 g · G 0,3 g cada 100 g')).toBeVisible();

    await page.goto('/health');
    await expect(meals(page).getByText('Arroz · 100 g · 130 kcal')).toBeVisible();

    await meals(page).getByRole('button', { name: 'Día anterior' }).click();
    await expect(meals(page).getByText('Ayer')).toBeVisible();
    await expect(meals(page).getByText('Todavía no cargaste comidas este día.')).toBeVisible();
    await meals(page).getByRole('button', { name: 'Día siguiente' }).click();
    await expect(meals(page).getByRole('button', { name: 'Día siguiente' })).toBeDisabled();

    const backup = await exportBackup(page);
    expect(backup.version).toBe(6);
    expect(backup.data.foods).toMatchObject([{ name: 'Arroz', kcalPer100g: 200 }]);
    expect(backup.data.mealEntries).toMatchObject([{ foodName: 'Arroz', grams: 100, kcalPer100g: 130 }]);
  });
});
