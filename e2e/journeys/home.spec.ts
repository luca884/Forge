import { test, expect } from '../fixtures/db-reset';
import { seedBodyEntries, seedMealEntries, seedSessions } from '../fixtures/seed';

test('Inicio muestra las áreas antes del diario y abre Comidas y Cuerpo/Salud', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL('/');
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { name: 'Inicio', level: 1 })).toBeVisible();
  const areas = main.getByRole('navigation', { name: 'Áreas' });
  await expect(areas.getByRole('heading')).toHaveText(['Entrenar', 'Comidas', 'Cuerpo/Salud', 'Recorridos']);
  const areaBox = (await areas.boundingBox())!;
  const diary = main.getByRole('region', { name: 'Diario de hoy' });
  await expect(diary.getByRole('heading', { name: 'Diario de hoy' })).toBeVisible();
  expect((await diary.boundingBox())!.y).toBeGreaterThanOrEqual(areaBox.y + areaBox.height);

  await areas.getByRole('link', { name: /^Comidas/ }).click();
  await expect(page).toHaveURL('/nutrition');
  const meals = main.getByRole('region', { name: 'Comidas' });
  await expect(meals.getByRole('heading', { name: 'Comidas', level: 1 })).toBeVisible();
  await expect(main.getByRole('heading', { name: 'Salud' })).toHaveCount(0);
  await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Inicio' }).click();
  await expect(page).toHaveURL('/');
  await areas.getByRole('link', { name: /^Cuerpo\/Salud/ }).click();
  await expect(page).toHaveURL('/health');
  await expect(main.getByRole('heading', { name: 'Salud', level: 1 })).toBeVisible();
});

test('el diario agrupa por día y no toma la hora de edición como hora del registro', async ({ page }) => {
  const now = new Date('2026-10-27T15:00:00Z');
  await page.clock.setFixedTime(now);
  await page.goto('/');
  await expect(page.getByText('Todavía no hay registros.')).toBeVisible();

  const { today, yesterday, startedAt, timeLabel } = await page.evaluate(() => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 8, 25);
    const date = new Intl.DateTimeFormat('sv-SE');
    return {
      today: date.format(now),
      yesterday: date.format(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)),
      startedAt: start.toISOString(),
      timeLabel: '08:25',
    };
  });
  const start = new Date(startedAt);
  await seedSessions(page, [{
    id: 'diary-session', routineId: 'routine', dayId: 'day', date: today,
    startedAt: start, createdAt: start, updatedAt: now, status: 'completed',
  }]);
  await seedMealEntries(page, [{
    id: 'diary-meal', day: today, meal: 'breakfast', foodId: null, foodName: 'Avena', grams: 40,
    kcalPer100g: 380, proteinPer100g: 13, carbsPer100g: 68, fatPer100g: 7, updatedAt: now.getTime(),
  }]);
  await seedBodyEntries(page, [{
    id: yesterday, weightKg: 80, waistCm: null, hipCm: null, chestCm: null,
    armCm: null, thighCm: null, calfCm: null, updatedAt: now.getTime(),
  }]);
  await page.reload();

  const diary = page.getByRole('region', { name: 'Diario de hoy' });
  const days = diary.getByRole('heading', { level: 3 });
  await expect(days).toHaveText(['Hoy', 'Ayer']);
  await expect(days.nth(0).locator('time')).toHaveAttribute('datetime', today);
  await expect(days.nth(1).locator('time')).toHaveAttribute('datetime', yesterday);
  const lists = diary.getByRole('list');
  await expect(lists).toHaveCount(2);
  const current = lists.nth(0);
  const previous = lists.nth(1);
  await expect(current.getByRole('link')).toHaveCount(2);
  await expect(previous.getByRole('link')).toHaveCount(1);
  const sessionTime = current.getByRole('link', { name: /Sesión de entrenamiento/ }).locator('time');
  await expect(sessionTime).toHaveText(timeLabel);
  await expect(sessionTime).toHaveAttribute('datetime', startedAt);
  for (const record of [current.getByRole('link', { name: /Desayuno.*Avena/ }), previous.getByRole('link', { name: /Registro corporal/ })]) {
    await expect(record).toBeVisible();
    await expect(record.locator('time')).toHaveCount(0);
    await expect(record).not.toContainText(/\b\d{1,2}:\d{2}\b/);
  }
});
