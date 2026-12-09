import { click, openCatalog, rice, seedCatalog, view } from '../pages/catalog.testing';
import { useSequentialIds } from '../pages/plates.testing';
import { heavyMeal, seedSettings, seedWeight, targetRows } from './day-targets.testing';
import { seedMeal, setupSection, today } from './nutrition-section.testing';
import { buttonByLabel, db, headerText, lastToast, moment, pressUndo, toasts, until } from './nutrition-section.quick.testing';

const arrozTile = 'Agregar Arroz (150 g · 195 kcal)';

/** Arroz usado hoy (150 g) para que figure en Frecuentes, con las metas de la persona de prueba. */
async function seedFrequentRice(): Promise<void> {
  await seedSettings();
  await seedWeight(80);
  await seedCatalog(rice);
  await seedMeal({ id: 'seed', foodId: 'arroz', foodName: 'Arroz', grams: 150, meal: 'lunch' });
}
const kcalRow = (page: Parameters<typeof view>[0]) => targetRows(page)[0]![1];
const entries = () => db().mealEntries.toArray();

describe('Agregar rápido', () => {
  setupSection();
  useSequentialIds();
  beforeEach(() => jest.spyOn(Date.prototype, 'getHours').mockReturnValue(20));

  it('defaults "Se suma a" to the suggested moment for the hour and lets you change it', async () => {
    const page = await openCatalog('/nutrition');
    const select = view(page).querySelector<HTMLSelectElement>('select#quick-add-meal')!;
    expect(view(page).querySelector('label[for="quick-add-meal"]')?.textContent).toBe('Se suma a');
    expect([...select.options].map((option) => option.textContent)).toEqual(['Desayuno', 'Almuerzo', 'Merienda', 'Cena (sugerido)', 'Snack']);
    expect(select.value).toBe('dinner');
    select.value = 'snack';
    select.dispatchEvent(new Event('change'));
    expect(select.value).toBe('snack');
  });

  it('one tap adds the food to the shown day and the chosen moment, with a toast, and undo takes it back', async () => {
    await seedFrequentRice();
    const page = await openCatalog('/nutrition');
    expect(kcalRow(page)).toBe('195 de 2.759 kcal');
    const tile = buttonByLabel(page, arrozTile)!;
    tile.click();
    await until(page, () => kcalRow(page) === '390 de 2.759 kcal');

    const added = (await entries()).filter(({ id }) => id !== 'seed');
    expect(added.map(({ day, meal, foodId, grams }) => ({ day, meal, foodId, grams }))).toEqual([{ day: today, meal: 'dinner', foodId: 'arroz', grams: 150 }]);
    expect(headerText(page, 'dinner')).toBe('Cena 1 ítem 195 kcal');
    expect(lastToast()).toMatchObject({ title: 'Agregaste Arroz (150 g) a Cena.', kind: 'success', action: { label: 'Deshacer' } });

    await pressUndo(page, () => kcalRow(page) === '195 de 2.759 kcal');
    expect(await entries()).toHaveLength(1);
    expect(headerText(page, 'dinner')).toBe('Cena Sin comidas 0 kcal');
    expect(document.activeElement).toBe(tile);
  });

  it('adds to the moment picked in the selector and updates and highlights its collapsed header', async () => {
    await seedFrequentRice();
    const page = await openCatalog('/nutrition');
    const select = view(page).querySelector<HTMLSelectElement>('#quick-add-meal')!;
    select.value = 'snack';
    select.dispatchEvent(new Event('change'));
    expect(moment(page, 'snack').header.getAttribute('aria-expanded')).toBe('false');

    buttonByLabel(page, arrozTile)!.click();
    await until(page, () => headerText(page, 'snack') === 'Snack 1 ítem 195 kcal');
    expect(moment(page, 'snack').header.getAttribute('aria-expanded')).toBe('false');
    expect(moment(page, 'snack').card.className).toContain('border-accent');
    expect(moment(page, 'dinner').card.className).not.toContain('border-accent');
    expect(lastToast().title).toBe('Agregaste Arroz (150 g) a Snack.');
  });

  it('shows the excess after tapping past the goal and goes back under it on undo', async () => {
    await seedSettings();
    await seedWeight(80);
    await seedCatalog(rice);
    await seedMeal({ id: 'seed', foodId: 'arroz', foodName: 'Arroz', ...heavyMeal, meal: 'lunch' });
    await seedMeal({ id: 'seed2', foodId: 'arroz', foodName: 'Arroz', ...heavyMeal, meal: 'lunch' });
    const page = await openCatalog('/nutrition');
    expect(targetRows(page)[0]).toEqual(['Calorías', '3.000 de 2.759 kcal', '+241 kcal de más']);
    buttonByLabel(page, arrozTile)!.click();
    await until(page, () => targetRows(page)[0]![2] === '+436 kcal de más');
    await pressUndo(page, () => targetRows(page)[0]![2] === '+241 kcal de más');
  });

  it('adds a favorite plate x1 as one group and undo removes all its entries', async () => {
    await seedCatalog(rice);
    await seedCatalog({ ...rice, id: 'pollo', name: 'Pollo' });
    const items = [{ foodId: 'arroz', grams: 100 }, { foodId: 'pollo', grams: 50 }];
    await db().savedPlates.put({ id: 'p1', name: 'Arroz con pollo', nameKey: 'arroz con pollo', items, favorite: true, updatedAt: 1 });
    const page = await openCatalog('/nutrition');
    await click(page, 'Favoritos1 ítem');
    buttonByLabel(page, 'Agregar Arroz con pollo (Plato · 195 kcal)')!.click();
    await until(page, () => headerText(page, 'dinner') === 'Cena 1 ítem 195 kcal');
    expect((await entries()).map(({ meal, plate }) => [meal, plate?.name])).toEqual([['dinner', 'Arroz con pollo'], ['dinner', 'Arroz con pollo']]);
    expect(lastToast().title).toBe('Agregaste Arroz con pollo a Cena.');
    await pressUndo(page, () => headerText(page, 'dinner') === 'Cena Sin comidas 0 kcal');
    expect(await entries()).toEqual([]);
  });

  it('says why nothing was added when the food is gone and leaves the day untouched', async () => {
    await seedFrequentRice();
    const page = await openCatalog('/nutrition');
    await db().foods.delete('arroz');
    buttonByLabel(page, arrozTile)!.click();
    await until(page, () => toasts().at(-1)?.kind === 'error');
    expect(lastToast()).toMatchObject({ title: 'No se pudo agregar', body: 'No existe ese alimento.', kind: 'error' });
    expect(await entries()).toHaveLength(1);
    expect(kcalRow(page)).toBe('195 de 2.759 kcal');
  });
});
