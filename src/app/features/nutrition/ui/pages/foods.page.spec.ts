import { click, currentUrl, openCatalog, renderCatalog, rice, riceSummary, rows, seedCatalog, setupCatalog, typeIn, view } from './catalog.testing';

const catalogUrl = '/nutrition/foods';
const gnocchi = { ...rice, id: 'noquis', name: 'Pasta de ñoquis' };

describe('FoodsPage', () => {
  setupCatalog();

  it('muestra los alimentos y sus valores cada 100 g, y abre la edición desde la fila', async () => {
    await seedCatalog(gnocchi, rice);
    const harness = await openCatalog(catalogUrl);

    expect(view(harness).querySelector('h1')?.textContent).toBe('Alimentos');
    expect(rows(harness)).toEqual([`Arroz ${riceSummary}`, `Pasta de ñoquis ${riceSummary}`]);
    const riceLink = view(harness).querySelector<HTMLAnchorElement>('li a[href="/nutrition/foods/arroz/edit"]');
    expect(riceLink).not.toBeNull();

    riceLink?.click();
    await renderCatalog(harness);
    expect(currentUrl()).toBe('/nutrition/foods/arroz/edit');
    expect(view(harness).querySelector('h1')?.textContent).toBe('Editar alimento');
  });

  it('filtra por un fragmento del nombre sin distinguir mayúsculas ni tildes, y vuelve a mostrar todo al limpiar', async () => {
    await seedCatalog(rice, gnocchi);
    const harness = await openCatalog(catalogUrl);

    typeIn(harness, 'Buscar alimentos', '  NOQUIS  ');
    await renderCatalog(harness);
    expect(rows(harness)).toEqual([`Pasta de ñoquis ${riceSummary}`]);
    expect(view(harness).textContent).not.toContain('No hay alimentos que coincidan.');

    typeIn(harness, 'Buscar alimentos', '');
    await renderCatalog(harness);
    expect(rows(harness)).toEqual([`Arroz ${riceSummary}`, `Pasta de ñoquis ${riceSummary}`]);
  });

  it('distingue una búsqueda sin coincidencias del catálogo vacío', async () => {
    await seedCatalog(rice);
    const harness = await openCatalog(catalogUrl);

    typeIn(harness, 'Buscar alimentos', 'pizza');
    await renderCatalog(harness);
    expect(rows(harness)).toEqual([]);
    expect(view(harness).textContent).toContain('No hay alimentos que coincidan.');
    expect(view(harness).textContent).not.toContain('Todavía no cargaste alimentos.');
  });

  it('muestra el catálogo vacío y permite cargar un alimento', async () => {
    const harness = await openCatalog(catalogUrl);

    expect(rows(harness)).toEqual([]);
    expect(view(harness).textContent).toContain('Todavía no cargaste alimentos.');
    expect(view(harness).textContent).not.toContain('No hay alimentos que coincidan.');

    await click(harness, 'Nuevo alimento');
    expect(currentUrl()).toBe('/nutrition/foods/new');
    expect(view(harness).querySelector('h1')?.textContent).toBe('Nuevo alimento');
  });

  it('vuelve a Salud desde el encabezado', async () => {
    const harness = await openCatalog(catalogUrl);

    await click(harness, 'Volver');
    expect(currentUrl()).toBe('/health');
    expect(view(harness).querySelector('h1')?.textContent).toBe('Salud');
  });
});
