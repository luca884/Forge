import { chooseFood, alertText } from './meal-form.testing';
import { click, currentUrl, field, openCatalog, renderCatalog, rice, seedCatalog, typeIn, view } from './catalog.testing';
import { chicken, ricePlate, ricePlateTotals, seedPlates, setupPlates, storedPlates, text } from './plates.testing';

const newUrl = '/nutrition/plates/new';

describe('PlateFormPage: new plate', () => {
  setupPlates();

  it('builds a plate from catalog foods with live totals, and saves only on "Guardar"', async () => {
    await seedCatalog(rice, chicken);
    const page = await openCatalog(newUrl);
    expect(view(page).querySelector('h1')?.textContent).toBe('Nuevo plato');
    typeIn(page, 'Nombre', ' Arroz  con pollo ');
    await chooseFood(page, 'Arroz');
    typeIn(page, 'Gramos de Arroz', '200');
    await chooseFood(page, 'Pollo');
    typeIn(page, 'Gramos de Pollo', '150');
    await renderCatalog(page);

    expect(text(page)).toContain(`Total: ${ricePlateTotals}`);
    expect(await storedPlates()).toEqual([]);
    await click(page, 'Guardar');
    expect(currentUrl()).toBe('/nutrition/plates');
    const [saved] = await storedPlates();
    expect(saved).toMatchObject({ name: 'Arroz con pollo', items: [{ foodId: 'arroz', grams: 200 }, { foodId: 'pollo', grams: 150 }] });
  });

  it('removes an ingredient, and refuses the same food twice', async () => {
    await seedCatalog(rice, chicken);
    const page = await openCatalog(newUrl);
    await chooseFood(page, 'Arroz');
    typeIn(page, 'Gramos de Arroz', '100');
    await chooseFood(page, 'Arroz');
    expect(alertText(page)).toBe('Ese alimento ya está en el plato.');
    await click(page, 'Quitar Arroz');
    expect(text(page)).not.toContain('Gramos de Arroz');
    expect(text(page)).toContain('Total: 0 kcal · P 0 g · C 0 g · G 0 g');
  });

  it('shows the domain message for a plate without ingredients or with bad grams, saving nothing', async () => {
    await seedCatalog(rice);
    const page = await openCatalog(newUrl);
    typeIn(page, 'Nombre', 'Vacío');
    await click(page, 'Guardar');
    expect(alertText(page)).toBe('Plato no válido: agregá al menos un alimento');
    await chooseFood(page, 'Arroz');
    await click(page, 'Guardar');
    expect(alertText(page)).toBe('Plato no válido: los gramos deben ser mayores a 0 y de hasta 10000');
    expect(await storedPlates()).toEqual([]);
    expect(currentUrl()).toBe(newUrl);
  });

  it('answers "Ya tenés un plato con ese nombre." for a repeated name, keeping the form', async () => {
    await seedCatalog(rice);
    await seedPlates(ricePlate({ items: [{ foodId: 'arroz', grams: 50 }] }));
    const page = await openCatalog(newUrl);
    typeIn(page, 'Nombre', 'ARROZ con POLLO');
    await chooseFood(page, 'Arroz');
    typeIn(page, 'Gramos de Arroz', '80');
    await click(page, 'Guardar');
    expect(alertText(page)).toBe('Ya tenés un plato con ese nombre.');
    expect(currentUrl()).toBe(newUrl);
    expect(field(page, 'Nombre').value).toBe('ARROZ con POLLO');
    expect(await storedPlates()).toHaveLength(1);
  });
});

describe('PlateFormPage: edit', () => {
  setupPlates();
  const editUrl = '/nutrition/plates/p1/edit';

  it('loads the plate, updates the totals as grams change and saves over the same plate', async () => {
    await seedCatalog(rice, chicken);
    await seedPlates(ricePlate());
    const page = await openCatalog(editUrl);
    expect(field(page, 'Nombre').value).toBe('Arroz con pollo');
    expect(field(page, 'Gramos de Arroz').value).toBe('200');
    expect(text(page)).toContain(`Total: ${ricePlateTotals}`);
    typeIn(page, 'Gramos de Arroz', '100');
    await renderCatalog(page);
    expect(text(page)).toContain('Total: 377,5 kcal · P 49,2 g · C 28 g · G 5,7 g');
    expect((await storedPlates())[0]?.items[0]?.grams).toBe(200);
    await click(page, 'Guardar');
    expect(currentUrl()).toBe('/nutrition/plates');
    const stored = await storedPlates();
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({ id: 'p1', items: [{ foodId: 'arroz', grams: 100 }, { foodId: 'pollo', grams: 150 }] });
  });

  it('warns about a food that is no longer in the catalog and lets you remove it', async () => {
    await seedCatalog(chicken);
    await seedPlates(ricePlate());
    const page = await openCatalog(editUrl);
    expect(text(page)).toContain('Hay un alimento que ya no está en el catálogo. Quitalo del plato.');
    expect(text(page)).toContain('Total: 247,5 kcal · P 46,5 g · C 0 g · G 5,4 g');
    await click(page, 'Quitar Alimento borrado');
    expect(text(page)).not.toContain('ya no está en el catálogo');
  });

  it('deletes only after confirming, and cancelling keeps the plate', async () => {
    await seedCatalog(rice, chicken);
    await seedPlates(ricePlate());
    const page = await openCatalog(editUrl);
    await click(page, 'Borrar plato');
    expect(text(page)).toContain('¿Borrar este plato? Las comidas ya registradas no cambian.');
    expect(await storedPlates()).toHaveLength(1);
    await click(page, 'Cancelar');
    expect(text(page)).not.toContain('¿Borrar este plato?');
    await click(page, 'Borrar plato');
    await click(page, 'Borrar');
    expect(await storedPlates()).toEqual([]);
    expect(currentUrl()).toBe('/nutrition/plates');
  });

  it('reports a plate that does not exist', async () => {
    const page = await openCatalog('/nutrition/plates/nope/edit');
    expect(alertText(page)).toBe('No existe ese plato.');
  });
});
