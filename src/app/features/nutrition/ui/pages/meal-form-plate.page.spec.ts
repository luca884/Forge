import type { RouterTestingHarness } from '@angular/router/testing';
import { click, currentUrl, field, openCatalog, renderCatalog, rice, seedCatalog, typeIn, view } from './catalog.testing';
import { alertText, editDay, editMealUrl, mealStorage, moment, newMealUrl, riceMeal, savedMeals, setMoment } from './meal-form.testing';
import { chicken, ricePlate, seedPlates, setupPlates, text, useSequentialIds } from './plates.testing';

const plateSelect = (page: RouterTestingHarness) => view(page).querySelector<HTMLSelectElement>('select[aria-label="Plato"]')!;

async function choosePlate(page: RouterTestingHarness, name: string): Promise<void> {
  const select = plateSelect(page);
  select.value = [...select.options].find((option) => option.text === name)!.value;
  select.dispatchEvent(new Event('change', { bubbles: true }));
  await renderCatalog(page);
}

async function openPlateMode(): Promise<RouterTestingHarness> {
  await seedCatalog(rice, chicken);
  await seedPlates(ricePlate());
  const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=dinner`);
  await click(page, 'Plato');
  return page;
}

describe('MealFormPage: registrar un plato', () => {
  setupPlates();
  useSequentialIds();

  it('offers Comida / Plato only when adding, and Plato replaces the food picker with the saved plates', async () => {
    await seedPlates(ricePlate(), ricePlate({ id: 'p2', name: 'Avena' }));
    const page = await openCatalog(newMealUrl);
    const toggle = [...view(page).querySelectorAll<HTMLButtonElement>('[aria-label="Qué registrás"] button')];
    expect(toggle.map((button) => [button.textContent?.trim(), button.getAttribute('aria-pressed')])).toEqual([['Comida', 'true'], ['Plato', 'false']]);
    await click(page, 'Plato');
    expect(view(page).querySelector('fg-food-picker')).toBeNull();
    const select = plateSelect(page);
    expect([...select.options].map((option) => option.text)).toEqual(['Elegí un plato', 'Arroz con pollo', 'Avena']);
    await click(page, 'Comida');
    expect(view(page).querySelector('fg-food-picker')).not.toBeNull();
    await mealStorage().save(riceMeal);
    await page.navigateByUrl(editMealUrl);
    await renderCatalog(page);
    expect(view(page).querySelector('fg-barcode-lookup')).toBeNull();
    expect(view(page).querySelector('[aria-label="Qué registrás"]')).toBeNull();
  });

  it('logs the whole plate at ×1,5 in the chosen moment and day as one group, previewing the totals first', async () => {
    const page = await openPlateMode();
    await choosePlate(page, 'Arroz con pollo');
    expect(field(page, 'Gramos de Arroz').value).toBe('200');
    expect(field(page, 'Gramos de Pollo').value).toBe('150');
    expect(text(page)).toContain('Aporta: 507,5 kcal · P 51,9 g · C 56 g · G 6 g');

    await click(page, '×1,5');
    expect(field(page, 'Factor').value).toBe('1,5');
    expect([field(page, 'Gramos de Arroz').value, field(page, 'Gramos de Pollo').value]).toEqual(['300', '225']);
    expect(text(page)).toContain('Aporta: 761,3 kcal · P 77,9 g · C 84 g · G 9 g');
    expect(await savedMeals()).toEqual([]);

    setMoment(page, 'lunch');
    await click(page, 'Guardar');
    expect(currentUrl()).toBe(`/nutrition?day=${editDay}`);
    const saved = await savedMeals();
    expect(saved.map(({ foodName, grams, meal, day }) => [foodName, grams, meal, day])).toEqual([
      ['Arroz', 300, 'lunch', editDay], ['Pollo', 225, 'lunch', editDay],
    ]);
    const groups = new Set(saved.map((entry) => entry.plate?.groupId));
    expect(groups.size).toBe(1);
    expect(saved[0]?.plate?.name).toBe('Arroz con pollo');
  });

  it('takes a free factor, and ×½ and ×1 quick buttons', async () => {
    const page = await openPlateMode();
    await choosePlate(page, 'Arroz con pollo');
    await click(page, '×½');
    expect(field(page, 'Gramos de Arroz').value).toBe('100');
    typeIn(page, 'Factor', '0,75');
    await renderCatalog(page);
    expect([field(page, 'Gramos de Arroz').value, field(page, 'Gramos de Pollo').value]).toEqual(['150', '112,5']);
    await click(page, '×1');
    expect(field(page, 'Gramos de Pollo').value).toBe('150');
  });

  it('logs the grams you edit for one ingredient and leaves the others as in the plate', async () => {
    const page = await openPlateMode();
    await choosePlate(page, 'Arroz con pollo');
    typeIn(page, 'Gramos de Pollo', '100');
    await renderCatalog(page);
    expect(text(page)).toContain('Aporta: 425 kcal · P 36,4 g · C 56 g · G 4,2 g');
    await click(page, 'Guardar');
    expect((await savedMeals()).map(({ foodName, grams }) => [foodName, grams])).toEqual([['Arroz', 200], ['Pollo', 100]]);
  });

  it('asks for a plate, and logs nothing when the factor is out of range', async () => {
    const page = await openPlateMode();
    await click(page, 'Guardar');
    expect(alertText(page)).toBe('Elegí un plato.');
    await choosePlate(page, 'Arroz con pollo');
    typeIn(page, 'Factor', '11');
    await click(page, 'Guardar');
    expect(alertText(page)).toBe('No se puede registrar el plato: el factor debe ser mayor a 0 y de hasta 10.');
    expect(await savedMeals()).toEqual([]);
    expect(currentUrl()).toContain(newMealUrl);
    expect(moment(page).value).toBe('dinner');
  });

  it('warns about a food that is gone from the catalog and does not let the plate be logged', async () => {
    await seedCatalog(chicken);
    await seedPlates(ricePlate());
    const page = await openCatalog(newMealUrl);
    await click(page, 'Plato');
    await choosePlate(page, 'Arroz con pollo');
    expect(text(page)).toContain('Hay un alimento que ya no está en el catálogo. Editá el plato.');
    expect([...view(page).querySelectorAll('button')].find((button) => button.textContent?.trim() === 'Guardar')?.disabled).toBe(true);
    expect(await savedMeals()).toEqual([]);
  });

  it('points to "Armar un plato" when there are no saved plates', async () => {
    const page = await openCatalog(newMealUrl);
    await click(page, 'Plato');
    expect(text(page)).toContain('Todavía no tenés platos guardados.');
    await click(page, 'Armar un plato');
    expect(currentUrl()).toBe('/nutrition/plates/new');
  });
});
