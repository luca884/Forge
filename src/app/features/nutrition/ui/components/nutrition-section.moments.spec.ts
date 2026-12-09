import { click, openCatalog, view } from '../pages/catalog.testing';
import { nextDay, previousDay, seedMeal, setupSection, yesterday } from './nutrition-section.testing';
import { moment } from './nutrition-section.quick.testing';

const expanded = (page: Parameters<typeof moment>[0], meal: string) => moment(page, meal).header.getAttribute('aria-expanded');
const allExpanded = (page: Parameters<typeof moment>[0]) => ['breakfast', 'lunch', 'teaTime', 'dinner', 'snack'].map((meal) => expanded(page, meal));

describe('Comidas del día (acordeón)', () => {
  setupSection();
  beforeEach(() => jest.spyOn(Date.prototype, 'getHours').mockReturnValue(20));

  it('opens only the suggested moment today, even when it is empty, and collapses the rest', async () => {
    await seedMeal({ id: 'l', meal: 'lunch' });
    const page = await openCatalog('/nutrition');
    expect(allExpanded(page)).toEqual(['false', 'false', 'false', 'true', 'false']);
    expect(moment(page, 'dinner').panel.hasAttribute('inert')).toBe(false);
    expect(moment(page, 'lunch').panel.hasAttribute('inert')).toBe(true);
    expect(moment(page, 'dinner').panel.textContent).toContain('Todavía no registraste la cena.');
  });

  it('on another day opens the first moment with meals instead of the suggested one', async () => {
    await seedMeal({ id: 'a', day: yesterday, meal: 'teaTime' });
    await seedMeal({ id: 'b', day: yesterday, meal: 'snack' });
    const page = await openCatalog('/nutrition');
    await click(page, previousDay);
    expect(allExpanded(page)).toEqual(['false', 'false', 'true', 'false', 'false']);
    await click(page, nextDay);
    expect(allExpanded(page)).toEqual(['false', 'false', 'false', 'true', 'false']);
  });

  it('wires each header as a button inside a heading to its panel, and a click toggles it', async () => {
    await seedMeal({ id: 'l', meal: 'lunch' });
    const page = await openCatalog('/nutrition');
    const { header, panel } = moment(page, 'lunch');
    expect(header.tagName).toBe('BUTTON');
    expect(header.closest('h3')).not.toBeNull();
    expect(header.getAttribute('aria-controls')).toBe(panel.id);
    expect(panel.getAttribute('role')).toBe('group');
    expect(panel.getAttribute('aria-labelledby')).toBe(header.id);
    // Enter y Espacio sobre un botón nativo producen este mismo click.
    await click(page, 'Almuerzo1 ítem195 kcal');
    expect([expanded(page, 'lunch'), panel.hasAttribute('inert')]).toEqual(['true', false]);
    await click(page, 'Almuerzo1 ítem195 kcal');
    expect([expanded(page, 'lunch'), panel.hasAttribute('inert')]).toEqual(['false', true]);
  });

  it('expands and collapses all moments from one control', async () => {
    const page = await openCatalog('/nutrition');
    const toggleAll = () => [...view(page).querySelectorAll('button')].find((b) => /^(Expandir|Contraer) todo$/.test(b.textContent!.trim()))!;
    expect(toggleAll().textContent?.trim()).toBe('Expandir todo');
    await click(page, 'Expandir todo');
    expect(allExpanded(page)).toEqual(Array(5).fill('true'));
    expect(toggleAll().textContent?.trim()).toBe('Contraer todo');
    await click(page, 'Contraer todo');
    expect(allExpanded(page)).toEqual(Array(5).fill('false'));
    await click(page, 'Expandir todo');
    await click(page, 'DesayunoSin comidas0 kcal');
    expect(toggleAll().textContent?.trim()).toBe('Expandir todo');
  });
});
