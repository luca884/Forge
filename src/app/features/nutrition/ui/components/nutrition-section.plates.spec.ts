import { click, currentUrl, field, openCatalog, renderCatalog, rice, rows, seedCatalog, typeIn, view } from '../pages/catalog.testing';
import { chicken, ricePlate, seedPlates, storedPlates, text } from '../pages/plates.testing';
import { openSection, seedMeal, setupSection } from './nutrition-section.testing';

const group = { groupId: 'g1', name: 'Fideos con pollo' };
const plateSection = (page: Parameters<typeof view>[0], name = group.name) =>
  view(page).querySelector<HTMLElement>(`section[aria-label="Plato ${name}"]`);

async function seedDay(): Promise<void> {
  await seedCatalog(rice, chicken);
  await seedMeal({ id: 'e1', foodId: 'arroz', foodName: 'Arroz', grams: 200, plate: group });
  await seedMeal({ id: 'e2', foodId: 'pollo', foodName: 'Pollo', grams: 150, plate: group, kcalPer100g: 165, proteinPer100g: 31, carbsPer100g: 0, fatPer100g: 3.6 });
  await seedMeal({ id: 'e3', foodId: 'arroz', foodName: 'Yogur', grams: 100, kcalPer100g: 60, proteinPer100g: 3, carbsPer100g: 5, fatPer100g: 3 });
}

describe('Comidas: platos agrupados', () => {
  setupSection();

  it('shows the entries of a plate under its name with their subtotal, each one still a link', async () => {
    await seedDay();
    const page = await openSection();
    const box = plateSection(page);
    expect(box?.textContent?.replace(/\s+/g, ' ')).toContain('Fideos con pollo 507,5 kcal · P 51,9 g · C 56 g · G 6 g');
    expect([...box!.querySelectorAll('li a')].map((a) => a.textContent?.trim())).toEqual([
      'Arroz · 200 g · 260 kcal', 'Pollo · 150 g · 247,5 kcal',
    ]);
    expect(rows(page)).toEqual(['Arroz · 200 g · 260 kcal', 'Pollo · 150 g · 247,5 kcal', 'Yogur · 100 g · 60 kcal']);
    expect(view(page).querySelector('dl')?.textContent).toContain('567,5 kcal · P 54,9 g · C 61 g · G 9 g');
    expect(view(page).querySelector('li a[href="/nutrition/meals/e1/edit"]')).not.toBeNull();
    // Embebida en Salud no puede guardar platos: ahí el grupo se ve, pero sin esas acciones.
    expect(text(page)).not.toContain('Guardar como plato');
    expect(text(page)).not.toContain('Elegir comidas');
  });

  it('links to "Mis platos" from Comidas', async () => {
    const page = await openCatalog('/nutrition');
    await click(page, 'Mis platos');
    expect(currentUrl()).toBe('/nutrition/plates');
  });
});

describe('Comidas: guardar como plato', () => {
  setupSection();

  it('saves a plate group as a plate under the name you give, leaving the day as it was', async () => {
    await seedDay();
    const page = await openCatalog('/nutrition');
    await click(page, 'Guardar «Fideos con pollo» como plato');
    expect((field(page, 'Nombre del plato')).value).toBe('Fideos con pollo');
    typeIn(page, 'Nombre del plato', 'Fideos del lunes');
    await click(page, 'Guardar');
    expect(text(page)).toContain('Plato «Fideos del lunes» guardado.');
    expect(await storedPlates()).toMatchObject([{ name: 'Fideos del lunes', items: [{ foodId: 'arroz', grams: 200 }, { foodId: 'pollo', grams: 150 }] }]);
    expect(rows(page)).toHaveLength(3);
    expect(view(page).querySelector('input[aria-label="Nombre del plato"]')).toBeNull();
  });

  it('saves a selection of entries, naming how many are chosen, and refuses a repeated name', async () => {
    await seedDay();
    await seedMeal({ id: 'e4', foodId: 'pollo', foodName: 'Pollo', grams: 80, kcalPer100g: 165, proteinPer100g: 31, carbsPer100g: 0, fatPer100g: 3.6 });
    await seedPlates(ricePlate({ items: [{ foodId: 'arroz', grams: 10 }] }));
    const page = await openCatalog('/nutrition');
    expect(view(page).querySelector('input[type="checkbox"]')).toBeNull();
    await click(page, 'Elegir comidas');
    expect(text(page)).not.toContain('Guardar como plato (');
    for (const label of ['Elegir Yogur · 100 g', 'Elegir Pollo · 80 g']) view(page).querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!.click();
    await renderCatalog(page);
    await click(page, 'Guardar como plato (2)');
    typeIn(page, 'Nombre del plato', 'arroz CON pollo');
    await click(page, 'Guardar');
    expect(view(page).querySelector('[role="alert"]')?.textContent?.trim()).toBe('Ya tenés un plato con ese nombre.');
    expect(await storedPlates()).toHaveLength(1);
    typeIn(page, 'Nombre del plato', 'Yogur con pollo');
    await click(page, 'Guardar');
    const stored = (await storedPlates()).find(({ name }) => name === 'Yogur con pollo');
    expect(stored?.items).toEqual([{ foodId: 'arroz', grams: 100 }, { foodId: 'pollo', grams: 80 }]);
  });
});
