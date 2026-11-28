import type { RouterTestingHarness } from '@angular/router/testing';
import { click, currentUrl, field, openCatalog, rice, riceSummary, rows, seedCatalog, setupCatalog, typeIn, view } from './catalog.testing';

const catalogUrl = '/nutrition/foods';
const newUrl = `${catalogUrl}/new`;
const editUrl = `${catalogUrl}/arroz/edit`;
const values = {
  Nombre: 'Arroz',
  'Calorías (kcal)': '130',
  'Proteína (g)': '2,7',
  'Carbohidratos (g)': '28',
  'Grasas (g)': '0,3',
};

function fill(harness: RouterTestingHarness, overrides: Partial<typeof values> = {}): void {
  for (const [label, value] of Object.entries({ ...values, ...overrides })) typeIn(harness, label, value);
}

function error(harness: RouterTestingHarness): string | undefined {
  return view(harness).querySelector('[role="alert"]')?.textContent?.trim();
}

describe('FoodFormPage', () => {
  setupCatalog();

  it('crea un alimento con valores cada 100 g, acepta la coma decimal y vuelve a la lista', async () => {
    const harness = await openCatalog(newUrl);

    expect(view(harness).querySelector('h1')?.textContent).toBe('Nuevo alimento');
    expect(view(harness).querySelector('legend')?.textContent).toContain('cada 100 g');
    expect(view(harness).textContent).not.toContain('Borrar alimento');
    for (const label of Object.keys(values)) {
      const input = field(harness, label);
      expect(input.value).toBe('');
      if (label !== 'Nombre') expect(input.inputMode).toBe('decimal');
    }

    fill(harness);
    await click(harness, 'Guardar');

    expect(currentUrl()).toBe(catalogUrl);
    expect(error(harness)).toBeUndefined();
    expect(rows(harness)).toEqual([`Arroz ${riceSummary}`]);
  });

  it('avisa si el nombre coincide sin mayúsculas ni tildes y no cambia el catálogo', async () => {
    await seedCatalog({ ...rice, id: 'noquis', name: 'Ñoquis' });
    const harness = await openCatalog(newUrl);
    fill(harness, { Nombre: 'noquis', 'Calorías (kcal)': '200' });

    await click(harness, 'Guardar');

    expect(currentUrl()).toBe(newUrl);
    expect(error(harness)).toBe('Ya tenés un alimento con ese nombre.');
    expect(field(harness, 'Nombre').value).toBe('noquis');
    await click(harness, 'Volver');
    expect(currentUrl()).toBe(catalogUrl);
    expect(rows(harness)).toEqual([`Ñoquis ${riceSummary}`]);
  });

  it.each([
    [{ Nombre: '' }, 'poné un nombre'],
    [{ 'Calorías (kcal)': '-1' }, 'los valores no pueden ser negativos ni vacíos'],
    [{ 'Proteína (g)': ' ' }, 'los valores no pueden ser negativos ni vacíos'],
    [{ 'Carbohidratos (g)': 'abc' }, 'los valores no pueden ser negativos ni vacíos'],
    [{ 'Grasas (g)': '' }, 'los valores no pueden ser negativos ni vacíos'],
    [{ 'Calorías (kcal)': '901' }, 'las calorías no pueden pasar de 900 cada 100 g'],
    [{ 'Carbohidratos (g)': '100' }, 'proteína, carbohidratos y grasas no pueden sumar más de 100 g cada 100 g'],
  ] satisfies [Partial<typeof values>, string][])('muestra el error del dominio para %j y no guarda', async (overrides, reason) => {
    const harness = await openCatalog(newUrl);
    fill(harness, overrides);

    await click(harness, 'Guardar');

    expect(currentUrl()).toBe(newUrl);
    expect(error(harness)).toBe(`Alimento no válido: ${reason}`);
    await click(harness, 'Volver');
    expect(currentUrl()).toBe(catalogUrl);
    expect(rows(harness)).toEqual([]);
    expect(view(harness).textContent).toContain('Todavía no cargaste alimentos.');
  });

  it('carga todos los valores en edición y guarda los cambios en la misma fila', async () => {
    await seedCatalog(rice);
    const harness = await openCatalog(editUrl);

    expect(view(harness).querySelector('h1')?.textContent).toBe('Editar alimento');
    for (const [label, value] of Object.entries(values)) expect(field(harness, label).value).toBe(value);
    expect(view(harness).textContent).toContain('Borrar alimento');

    typeIn(harness, 'Nombre', 'Arroz cocido');
    typeIn(harness, 'Calorías (kcal)', '131,5');
    await click(harness, 'Guardar');

    expect(currentUrl()).toBe(catalogUrl);
    expect(error(harness)).toBeUndefined();
    expect(rows(harness)).toEqual(['Arroz cocido 131,5 kcal · P 2,7 g · C 28 g · G 0,3 g cada 100 g']);
    expect(view(harness).querySelector('li a')?.getAttribute('href')).toBe(editUrl);
  });

  it('borra el alimento al editar y vuelve al catálogo', async () => {
    await seedCatalog(rice, { ...rice, id: 'pollo', name: 'Pollo' });
    const harness = await openCatalog(editUrl);

    await click(harness, 'Borrar alimento');

    expect(currentUrl()).toBe(catalogUrl);
    expect(error(harness)).toBeUndefined();
    expect(rows(harness)).toEqual([`Pollo ${riceSummary}`]);
  });

  it('avisa si el id no existe y no muestra controles de edición', async () => {
    const url = `${catalogUrl}/no-existe/edit`;
    const harness = await openCatalog(url);

    expect(currentUrl()).toBe(url);
    expect(error(harness)).toBe('No existe ese alimento.');
    expect(view(harness).querySelector('form')).toBeNull();
    expect(view(harness).textContent).not.toContain('Borrar alimento');

    await click(harness, 'Volver');
    expect(currentUrl()).toBe(catalogUrl);
    expect(rows(harness)).toEqual([]);
  });
});
