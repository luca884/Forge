import { test, expect } from '../fixtures/db-reset';

const INSET = 28;

test('the top safe area stays outside the scrollport and the bottom navigation stays fixed', async ({ page }) => {
  await page.goto('/');
  await page.evaluate((inset) => {
    // Stand in for the CSS value injected by Capacitor's SystemBars plugin.
    document.documentElement.style.setProperty('--safe-area-inset-top', `${inset}px`);
  }, INSET);
  const main = page.getByRole('main');
  const nav = page.getByRole('navigation', { name: 'Principal' });
  await expect(page.getByRole('heading', { name: 'Inicio', exact: true })).toBeVisible();
  expect((await main.boundingBox())?.y).toBe(INSET);
  const footerBefore = await nav.boundingBox();

  await page.getByRole('link', { name: /Cuerpo\/Salud/ }).click();
  const header = page.locator('fg-page-header');
  await expect(header.getByRole('heading', { name: 'Salud', exact: true })).toBeVisible();
  await main.evaluate((el) => el.scrollBy(0, 180));
  await expect.poll(() => main.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  expect((await main.boundingBox())?.y).toBe(INSET);
  expect(await main.evaluate((el, y) => el.contains(document.elementFromPoint(innerWidth / 2, y)), INSET - 1)).toBe(false);
  expect(await nav.boundingBox()).toEqual(footerBefore);
});

for (const { name, path, label, shared } of [
  { name: 'body measurement', path: '/health/body/new', label: 'Peso', shared: true },
  { name: 'body date', path: '/health/body/new', label: 'Fecha', shared: false },
  { name: 'meal date', path: '/nutrition/meals/new', label: 'Día', shared: false },
  { name: 'exercise select', path: '/exercises/new', label: 'Grupo muscular', shared: false },
]) {
  test(`${name} uses one inset focus indicator without changing the field radius`, async ({ page }, testInfo) => {
    await page.goto(path);
    const control = page.getByLabel(label);
    const field = shared ? control.locator('..') : control;
    const radius = await field.evaluate((el) => getComputedStyle(el).borderRadius);

    await control.focus();
    await expect(control).toBeFocused();
    await page.screenshot({ path: testInfo.outputPath('focused.png') });
    await expect(field).toHaveCSS('border-radius', radius);
    await expect(field).toHaveCSS('outline-width', '2px');
    await expect(field).toHaveCSS('outline-style', 'solid');
    await expect(field).toHaveCSS('outline-offset', '-2px');
    await expect(field).toHaveCSS('box-shadow', 'none');
    if (shared) await expect(control).toHaveCSS('outline-style', 'none');

    // Chromium's date inputs spend several Tab presses on their own date segments.
    do {
      await page.keyboard.press('Tab');
    } while (await control.evaluate((el) => el === document.activeElement));
    await expect(field).toHaveCSS('outline-style', 'none');
    await page.keyboard.press('Shift+Tab');
    await expect(control).toBeFocused();
    await expect(field).toHaveCSS('outline-style', 'solid');
  });
}
