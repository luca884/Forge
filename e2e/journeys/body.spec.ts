import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/db-reset';
import { seedBodyEntries, seedProfile, type SeedBodyEntry } from '../fixtures/seed';

/** Local day ids (YYYY-MM-DD) in the browser's time zone, today first, `count` days back. */
function recentDayIds(page: Page, count: number): Promise<string[]> {
  return page.evaluate((n) => {
    const pad = (v: number): string => String(v).padStart(2, '0');
    const now = new Date();
    return Array.from({ length: n }, (_, back) => {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back);
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    });
  }, count);
}

const entry = (id: string, change: Partial<SeedBodyEntry> = {}): SeedBodyEntry => ({
  id,
  weightKg: null,
  waistCm: null,
  hipCm: null,
  chestCm: null,
  armCm: null,
  thighCm: null,
  calfCm: null,
  updatedAt: 1,
  ...change,
});

async function boot(page: Page): Promise<void> {
  // Navigate first: Angular opens the database before the seed helpers write to it.
  await page.goto('/');
  await page.waitForLoadState('networkidle');
}

async function exportBackup(page: Page): Promise<{ version: number; data: { bodyEntries: SeedBodyEntry[] } }> {
  await page.goto('/profile');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exportar respaldo (JSON)' }).click(),
  ]);
  return JSON.parse(await readFile((await download.path())!, 'utf-8'));
}

const body = (page: Page) => page.locator('fg-body-section');

test.describe('J26 — Peso y medidas', () => {
  test('J26.1 — carga el primer registro desde Salud y lo ve en la tarjeta y la tendencia', async ({ page }) => {
    await boot(page);
    await page.goto('/health');
    await expect(body(page).getByText('Todavía no cargaste tu peso ni tus medidas.')).toBeVisible();

    await body(page).getByRole('button', { name: 'Cargar registro' }).click();
    await expect(page).toHaveURL(/\/health\/body\/new$/);
    await expect(page.getByRole('heading', { name: 'Nuevo registro', level: 1 })).toBeVisible();
    await page.getByLabel('Peso').fill('82,4');
    await page.getByLabel('Cintura').fill('84');
    await page.getByRole('button', { name: 'Guardar' }).click();

    await expect(page).toHaveURL(/\/health$/);
    await expect(body(page).locator('dd', { hasText: '82,4 kg' })).toBeVisible();
    await expect(body(page).locator('dd', { hasText: '84 cm' })).toBeVisible();
    await expect(body(page).getByText('Cadera')).toHaveCount(0);
    await expect(page.getByRole('img', { name: 'Peso por día, últimos 7 días' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Cintura por día, últimos 7 días' })).toBeVisible();
  });

  test('J26.2 — en lb muestra y edita en lb, y guardar el mismo día lo reemplaza', async ({ page }) => {
    await boot(page);
    const now = new Date();
    await seedProfile(page, { id: 'me', name: 'Luca', preferredUnit: 'lb', createdAt: now, updatedAt: now });
    const [today, before] = await recentDayIds(page, 4).then((ids) => [ids[0]!, ids[3]!]);
    await seedBodyEntries(page, [entry(before, { weightKg: 83 }), entry(today, { weightKg: 82.4, waistCm: 84 })]);

    await page.goto('/health');
    await expect(body(page).locator('dd', { hasText: '181,7 lb' })).toBeVisible();
    await expect(body(page).getByText('Cambio en el período: −1,3 lb')).toBeVisible();

    await body(page).getByRole('button', { name: 'Editar' }).click();
    await expect(page).toHaveURL(new RegExp(`/health/body/${today}/edit$`));
    await expect(page.getByLabel('Peso')).toHaveValue('181.7');
    await page.getByLabel('Cintura').fill('83');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(body(page).locator('dd', { hasText: '83 cm' })).toBeVisible();

    // A new entry on the same day replaces the edited one (one per day).
    await body(page).getByRole('button', { name: 'Cargar registro' }).click();
    await page.getByLabel('Gemelo').fill('38');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(body(page).locator('dd', { hasText: '38 cm' })).toBeVisible();
    await expect(body(page).getByText('181,7 lb')).toHaveCount(0);

    const backup = await exportBackup(page);
    expect(backup.data.bodyEntries.map((e) => e.id)).toEqual([before, today]);
    expect(backup.data.bodyEntries[1]).toMatchObject({ weightKg: null, waistCm: null, calfCm: 38 });
  });

  test('J26.3 — sin peso ni medidas no guarda y lo explica', async ({ page }) => {
    await boot(page);
    await page.goto('/health/body/new');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByRole('alert')).toHaveText('Registro corporal no válido: cargá el peso o al menos una medida');
    await expect(page).toHaveURL(/\/health\/body\/new$/);
  });

  test('J26.4 — borra el registro y el respaldo (versión 7) lo refleja', async ({ page }) => {
    await boot(page);
    const [today] = await recentDayIds(page, 1);
    await seedBodyEntries(page, [entry(today!, { weightKg: 80 })]);

    const saved = await exportBackup(page);
    expect(saved.version).toBe(10);
    expect(saved.data.bodyEntries).toEqual([entry(today!, { weightKg: 80 })]);

    await page.goto('/health');
    await body(page).getByRole('button', { name: 'Editar' }).click();
    await page.getByRole('button', { name: 'Borrar registro' }).click();
    const prompt = page.getByRole('group', { name: '¿Borrar este registro? No se puede deshacer.' });
    await prompt.getByRole('button', { name: 'Cancelar' }).click();
    await expect(page).toHaveURL(/\/health\/body\/[^/]+\/edit$/);
    await expect(prompt).toHaveCount(0);
    await page.goto('/health');
    await body(page).locator('dd', { hasText: /^80 kg$/ }).waitFor();
    await body(page).getByRole('button', { name: 'Editar' }).click();
    await page.getByRole('button', { name: 'Borrar registro' }).click();
    await prompt.getByRole('button', { name: 'Borrar', exact: true }).click();
    await expect(page).toHaveURL(/\/health$/);
    await expect(body(page).getByText('Todavía no cargaste tu peso ni tus medidas.')).toBeVisible();

    expect((await exportBackup(page)).data.bodyEntries).toEqual([]);
  });

  test('J26.5 — abre y edita un registro anterior al período de los gráficos', async ({ page }) => {
    await boot(page);
    const days = await recentDayIds(page, 61);
    const today = days[0]!;
    const older = days[60]!;
    await seedBodyEntries(page, [entry(older, { waistCm: 84.5 }), entry(today, { weightKg: 82.4 })]);

    await page.goto('/health');
    await expect(page.getByRole('img', { name: 'Peso por día, últimos 7 días' })).toBeVisible();
    await page.getByRole('button', { name: '30 días' }).click();
    await expect(page.getByRole('img', { name: 'Peso por día, últimos 30 días' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Cintura por día, últimos 30 días' })).toHaveCount(0);

    await body(page).getByText('Historial de registros', { exact: true }).click();
    const olderLink = body(page).getByRole('link', { name: /Cintura: 84,5 cm/ });
    await expect(olderLink).toHaveAttribute('href', `/health/body/${older}/edit`);
    await olderLink.click();
    await expect(page).toHaveURL(new RegExp(`/health/body/${older}/edit$`));
    await expect(page.getByRole('heading', { name: 'Editar registro', level: 1 })).toBeVisible();
    await expect(page.getByLabel('Peso')).toHaveValue('');
    await expect(page.getByLabel('Cintura')).toHaveValue('84.5');
    await page.getByLabel('Cintura').fill('85');
    await page.getByRole('button', { name: 'Guardar' }).click();

    await expect(page).toHaveURL(/\/health$/);
    await body(page).getByText('Historial de registros', { exact: true }).click();
    await expect(body(page).getByRole('link', { name: /Cintura: 85 cm/ })).toHaveAttribute('href', `/health/body/${older}/edit`);
    await expect(body(page).getByText('Último registro:', { exact: false })).toBeVisible();
  });
});
