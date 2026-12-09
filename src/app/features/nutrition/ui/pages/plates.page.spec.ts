import { click, currentUrl, openCatalog, renderCatalog, rows, seedCatalog, rice, view } from './catalog.testing';
import { chicken, ricePlate, ricePlateTotals, seedPlates, setupPlates, text } from './plates.testing';

const listUrl = '/nutrition/plates';

describe('PlatesPage', () => {
  setupPlates();

  it('lists the plates by name with their totals, and opens the editor from a row', async () => {
    await seedCatalog(rice, chicken);
    await seedPlates(ricePlate(), ricePlate({ id: 'p2', name: 'Pollo solo', items: [{ foodId: 'pollo', grams: 100 }] }));
    const page = await openCatalog(listUrl);

    expect(view(page).querySelector('h1')?.textContent).toBe('Mis platos');
    expect(rows(page)).toEqual([`Arroz con pollo ${ricePlateTotals}`, 'Pollo solo 165 kcal · P 31 g · C 0 g · G 3,6 g']);
    view(page).querySelector<HTMLAnchorElement>('li a[href="/nutrition/plates/p1/edit"]')?.click();
    await renderCatalog(page);
    expect(currentUrl()).toBe('/nutrition/plates/p1/edit');
    expect(view(page).querySelector('h1')?.textContent).toBe('Editar plato');
  });

  it('says so when there are no plates, and "Nuevo plato" opens the empty editor', async () => {
    const page = await openCatalog(listUrl);
    expect(rows(page)).toEqual([]);
    expect(text(page)).toContain('Todavía no armaste platos.');
    await click(page, 'Nuevo plato');
    expect(currentUrl()).toBe('/nutrition/plates/new');
    expect(view(page).querySelector('h1')?.textContent).toBe('Nuevo plato');
  });

  it('warns on a plate whose food is no longer in the catalog and totals only the foods that remain', async () => {
    await seedCatalog(chicken);
    await seedPlates(ricePlate());
    const page = await openCatalog(listUrl);
    expect(rows(page)).toEqual([
      'Arroz con pollo 247,5 kcal · P 46,5 g · C 0 g · G 5,4 g Hay un alimento que ya no está en el catálogo.',
    ]);
  });
});
