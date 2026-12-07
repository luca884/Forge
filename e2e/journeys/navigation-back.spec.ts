import { test, expect } from '../fixtures/db-reset';

test('highlights the owning tab and updates it on browser Back through internal pages and Historial', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Principal' });
  const activeTab = nav.locator('a.active[aria-current="page"]');
  await expect(activeTab).toHaveText('Inicio');

  await page.getByRole('link', { name: /Cuerpo\/Salud/ }).click();
  await expect(page).toHaveURL(/\/health$/);
  await expect(activeTab).toHaveText('Inicio');

  await nav.getByRole('link', { name: 'Entrenar' }).click();
  await page.getByRole('navigation', { name: 'Entrenar' }).getByRole('link', { name: 'Progreso' }).click();
  await expect(page).toHaveURL(/\/progress$/);
  await expect(activeTab).toHaveText('Entrenar');

  await nav.getByRole('link', { name: 'Historial' }).click();
  await expect(page).toHaveURL(/\/history$/);
  await expect(activeTab).toHaveText('Historial');

  // Browser router history only: Chromium cannot exercise Android's hardware button.
  for (const [url, label] of [
    [/\/progress$/, 'Entrenar'], [/\/training$/, 'Entrenar'],
    [/\/health$/, 'Inicio'], [/\/$/, 'Inicio'],
  ] as const) {
    await page.goBack();
    await expect(page).toHaveURL(url);
    await expect(activeTab).toHaveText(label);
  }
});

test('Alimentos sube a Comidas aunque se haya abierto desde Salud', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: /Cuerpo\/Salud/ }).click();
  await page.getByRole('link', { name: 'Mis alimentos' }).click();
  await expect(page).toHaveURL('/nutrition/foods');
  await page.getByRole('button', { name: 'Volver', exact: true }).click();
  await expect(page).toHaveURL('/nutrition');
  await page.goBack();
  await expect(page).toHaveURL('/health');
});

test('guardar una comida vuelve al día elegido y Atrás no reabre el formulario', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: /Comidas/ }).click();
  await page.getByRole('button', { name: 'Día anterior' }).click();
  await expect(page.getByText('Ayer', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Agregar comida' }).click();
  const day = await page.getByLabel('Día', { exact: true }).inputValue();
  await page.getByRole('button', { name: 'Elegir alimento', exact: true }).click();
  await page.getByRole('button', { name: 'No lo encuentro: cargar alimento nuevo' }).click();
  await page.getByLabel('Nombre').fill('Arroz');
  await page.getByLabel('Calorías (kcal)').fill('130');
  await page.getByLabel('Proteína (g)').fill('2');
  await page.getByLabel('Carbohidratos (g)').fill('28');
  await page.getByLabel('Grasas (g)').fill('0');
  await page.getByLabel('Gramos', { exact: true }).fill('50');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page).toHaveURL(`/nutrition?day=${day}`);
  await expect(page.getByText('Arroz · 50 g · 65 kcal')).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL('/');
});
