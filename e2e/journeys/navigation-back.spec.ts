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
