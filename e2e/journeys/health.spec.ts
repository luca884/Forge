import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/db-reset';
import { seedHealthDays, type SeedHealthDay } from '../fixtures/seed';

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

const day = (id: string, steps: number | null): SeedHealthDay => ({
  id,
  steps,
  distanceMeters: steps === null ? null : steps * 0.75,
  caloriesKcal: steps === null ? null : 2000,
  heartRate: steps === null ? null : { avg: 72, min: 51, max: 130, samples: 96 },
  oxygenSaturation: steps === null ? null : { avg: 97, min: 94, max: 99, samples: 12 },
  syncedAt: 1,
});

async function openHealthFromProfile(page: Page): Promise<void> {
  await page.goto('/profile');
  await page.getByRole('button', { name: 'Salud', exact: true }).click();
  await expect(page).toHaveURL(/\/health$/);
  await expect(page.getByRole('heading', { name: 'Salud', level: 1, exact: true })).toBeVisible();
}

test.describe('J25 — Salud', () => {
  test('el resultado de Health Connect queda entre la barra de estado y la navegación', async ({ page }) => {
    await page.addInitScript(() => {
      const metrics = ['steps', 'heartRate', 'oxygenSaturation'];
      Object.assign(window, {
        CapacitorCustomPlatform: { name: 'android' },
        Capacitor: {
          PluginHeaders: [{
            name: 'Health',
            methods: ['isAvailable', 'requestAuthorization', 'readSamples'].map((name) => ({ name, rtype: 'promise' })),
          }],
          nativePromise: (_plugin: string, method: string, options: { startDate: string }) => {
            switch (method) {
              case 'isAvailable': return Promise.resolve({ available: true });
              case 'requestAuthorization': return Promise.resolve({ readAuthorized: metrics });
              case 'readSamples': return Promise.resolve({ samples: [{ startDate: options.startDate, value: 95 }] });
              default: return Promise.reject(new Error(method));
            }
          },
        },
      });
    });
    await page.goto('/health');
    await page.evaluate(() => document.documentElement.style.setProperty('--safe-area-inset-top', '28px'));
    await expect(page.getByText('Todavía no hay datos de hoy.')).toBeVisible();
    await page.getByRole('button', { name: 'Sincronizar con Health Connect' }).click();
    const status = page.getByRole('status').filter({ hasText: 'Pasos, frecuencia cardíaca y saturación en 30 días de los últimos 30' });
    await expect(status).toBeInViewport({ ratio: 1 });
    const statusBox = (await status.boundingBox())!;
    const navBox = (await page.getByRole('navigation', { name: 'Principal' }).boundingBox())!;
    expect(statusBox.y).toBeGreaterThanOrEqual(28);
    expect(statusBox.y + statusBox.height).toBeLessThanOrEqual(navBox.y);
  });

  test('J25.1 — sin datos guardados, muestra guiones y explica que leer solo funciona en Android', async ({ page }) => {
    await openHealthFromProfile(page);
    await expect(page.getByText('Todavía no hay datos de hoy.')).toBeVisible();
    await expect(page.getByText('Sin datos en este período')).toHaveCount(3);
    await expect(page.getByText(/solo funciona en la app de Android con Health Connect/)).toBeVisible();
    await expect(page.getByRole('button', { name: /Sincronizar/ })).toHaveCount(0);
  });

  test('J25.2 — con datos guardados, muestra hoy y la tendencia de 7 y de 30 días', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    const [today, yesterday, tenDaysAgo] = await recentDayIds(page, 11).then((ids) => [ids[0]!, ids[1]!, ids[10]!]);
    await seedHealthDays(page, [day(today, 8123), day(yesterday, 4000), day(tenDaysAgo, 12000)]);

    await openHealthFromProfile(page);
    await expect(page.locator('dd', { hasText: /^8\.123$/ })).toBeVisible();
    await expect(page.getByText('6,09 km', { exact: true })).toBeVisible();
    // Las calorías quemadas del día se ven en la tarjeta Hoy y, desde Comidas, junto a lo consumido.
    const todayCard = page.locator('fg-card').filter({ has: page.getByRole('heading', { name: 'Hoy', exact: true }) });
    await expect(todayCard.getByText('2.000 kcal', { exact: true })).toBeVisible();
    await expect(page.locator('fg-nutrition-section').getByText('2.000 kcal', { exact: true })).toBeVisible();
    await expect(page.getByText('51–130 lpm', { exact: true })).toBeVisible();
    await expect(page.getByText('97 %', { exact: true }).first()).toBeVisible();

    // 7 days: today and yesterday only (the 10-days-ago row is outside).
    await expect(page.getByText('Promedio: 6.062 pasos por día')).toBeVisible();
    await expect(page.getByRole('img', { name: 'Pasos por día, últimos 7 días' })).toBeVisible();
    await expect(page.getByRole('button', { name: '7 días' })).toHaveAttribute('aria-pressed', 'true');

    await page.getByRole('button', { name: '30 días' }).click();
    await expect(page.getByRole('button', { name: '30 días' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText('Promedio: 8.041 pasos por día')).toBeVisible();
    await expect(page.getByRole('img', { name: 'Pasos por día, últimos 30 días' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Frecuencia cardíaca promedio por día, últimos 30 días' })).toBeVisible();
  });

  test('J25.3 — los datos de salud viajan en el respaldo (versión 7)', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    const [today] = await recentDayIds(page, 1);
    await seedHealthDays(page, [day(today!, 5000)]);

    await page.goto('/profile');
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Exportar respaldo (JSON)' }).click(),
    ]);
    const raw = JSON.parse(await readFile((await download.path())!, 'utf-8'));
    expect(raw.version).toBe(10);
    expect(raw.data.healthDaily).toEqual([day(today!, 5000)]);
  });

  test('J25.4 — composición: carga los informes, ve el último con su diferencia, edita, rechaza pisar otra fecha y borra', async ({ page }) => {
    const section = page.locator('fg-composition-section');
    const masses = (adipose: string, muscle: string, bone: string, residual: string, skin: string, skinfolds: string) =>
      ({ 'Masa adiposa': adipose, 'Masa muscular': muscle, 'Masa ósea': bone, 'Masa residual': residual, 'Masa de la piel': skin, 'Suma de 6 pliegues': skinfolds });
    const fillReport = async (date: string, values: Record<string, string>) => {
      await page.getByLabel('Fecha').fill(date);
      for (const [label, value] of Object.entries(values)) await page.getByLabel(label).fill(value);
      await page.getByRole('button', { name: 'Guardar' }).click();
      await expect(page).toHaveURL(/\/health$/);
    };

    await page.goto('/health');
    await expect(section.getByText('Todavía no cargaste ningún informe de composición.')).toBeVisible();
    await section.getByRole('button', { name: 'Cargar primer informe' }).click();
    await expect(page).toHaveURL(/\/health\/composition\/new$/);
    await fillReport('2025-01-15', masses('20', '40', '8', '8', '4', '95'));
    await section.getByRole('button', { name: 'Cargar informe' }).click();
    await fillReport('2025-04-15', masses('19', '40,5', '8', '7,9', '3,9', '88'));

    // El último informe: kg y % de cada masa, el total, los pliegues y la diferencia con el anterior.
    await expect(section.getByText('Último informe: 15 abr 2025')).toBeVisible();
    const row = (label: string) => section.locator('dl > div').filter({ hasText: label });
    await expect(row('Masa adiposa')).toContainText('19,00 kg · 24,0 %');
    await expect(row('Masa muscular')).toContainText('40,50 kg · 51,1 %');
    await expect(row('Total')).toContainText('79,30 kg');
    await expect(row('Suma de 6 pliegues')).toContainText('88 mm');
    await expect(section.getByText('−1,00 kg', { exact: true })).toBeVisible();
    await expect(section.getByText('+0,50 kg', { exact: true })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Masa adiposa (kg) por informe' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Masa muscular (kg) por informe' })).toBeVisible();
    await expect(section.locator('li a')).toHaveText([/15 abr 2025/, /15 ene 2025/]);

    // Editar el informe viejo cambia la diferencia del último.
    await section.getByRole('link', { name: /15 ene 2025/ }).click();
    await expect(page).toHaveURL(/\/health\/composition\/2025-01-15\/edit$/);
    await expect(page.getByLabel('Masa adiposa')).toHaveValue('20');
    await page.getByLabel('Masa adiposa').fill('21');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page).toHaveURL(/\/health$/);
    await expect(section.getByText('−2,00 kg', { exact: true })).toBeVisible();

    // Mover un informe a una fecha que ya tiene otro se rechaza y no pisa nada.
    await section.getByRole('link', { name: /15 ene 2025/ }).click();
    await page.getByLabel('Fecha').fill('2025-04-15');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByRole('alert')).toHaveText('Ya hay un informe del 15/04/2025. Editá ese o borralo primero.');
    await expect(page).toHaveURL(/\/health\/composition\/2025-01-15\/edit$/);
    await page.goto('/health');
    await expect(section.locator('li a')).toHaveText([/15 abr 2025/, /15 ene 2025/]);
    await expect(section.getByText('−2,00 kg', { exact: true })).toBeVisible();

    // Borrar con confirmación: queda un solo informe y sin diferencia.
    await section.getByRole('link', { name: /15 abr 2025/ }).click();
    await page.getByRole('button', { name: 'Borrar informe' }).click();
    await page.getByRole('group', { name: '¿Borrar este informe? No se puede deshacer.' }).getByRole('button', { name: 'Borrar', exact: true }).click();
    await expect(page).toHaveURL(/\/health$/);
    await expect(section.locator('li a')).toHaveText([/15 ene 2025/]);
    await expect(section.getByText('Último informe: 15 ene 2025')).toBeVisible();
    await expect(section.getByText('Diferencia con el informe anterior')).toHaveCount(0);
  });
});
