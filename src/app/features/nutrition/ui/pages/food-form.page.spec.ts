import { TestBed } from '@angular/core/testing';
import type { RouterTestingHarness } from '@angular/router/testing';
import { DexieFoodRepository } from '../../data/dexie-food.repository';
import { click, currentUrl, field, openCatalog, rice, riceSummary, rows, seedCatalog, setupCatalog, typeIn, view } from './catalog.testing';
import { mealStorage, riceMeal, savedMeals } from './meal-form.testing';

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

function foods(): DexieFoodRepository {
  return TestBed.inject(DexieFoodRepository);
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

  it('guarda la porción del envase y la medida casera tal como las escribe el envase', async () => {
    const harness = await openCatalog(newUrl);
    fill(harness);
    typeIn(harness, 'Porción del envase (g)', '30');
    typeIn(harness, 'Medida casera', '2 galletitas');

    await click(harness, 'Guardar');

    expect(currentUrl()).toBe(catalogUrl);
    expect(error(harness)).toBeUndefined();
    expect(rows(harness)).toEqual([`Arroz ${riceSummary}`]);
    expect(await foods().get('nuevo')).toMatchObject({ servingGrams: 30, servingLabel: '2 galletitas' });
  });

  it('edita la porción sin tocar el código de barras', async () => {
    await seedCatalog({ ...rice, gtin: '4006381333931', servingGrams: 30, servingLabel: '2 galletitas' });
    const harness = await openCatalog(editUrl);
    expect(field(harness, 'Porción del envase (g)').value).toBe('30');
    expect(field(harness, 'Medida casera').value).toBe('2 galletitas');

    typeIn(harness, 'Porción del envase (g)', '35');
    await click(harness, 'Guardar');

    expect(currentUrl()).toBe(catalogUrl);
    expect(await foods().get('arroz')).toMatchObject({
      gtin: '4006381333931', servingGrams: 35, servingLabel: '2 galletitas', kcalPer100g: 130,
    });
  });

  it('borra la porción del envase solo cuando los campos se vacían', async () => {
    await seedCatalog({ ...rice, gtin: '4006381333931', servingGrams: 30, servingLabel: '2 galletitas' });
    const harness = await openCatalog(editUrl);

    typeIn(harness, 'Porción del envase (g)', '');
    typeIn(harness, 'Medida casera', '');
    await click(harness, 'Guardar');

    expect(currentUrl()).toBe(catalogUrl);
    const saved = await foods().get('arroz');
    expect(saved).toMatchObject({ gtin: '4006381333931' });
    expect(Object.keys(saved ?? {})).not.toContain('servingGrams');
    expect(Object.keys(saved ?? {})).not.toContain('servingLabel');
  });

  it('carga los valores como los imprime el envase y los guarda cada 100 g', async () => {
    const harness = await openCatalog(newUrl);
    typeIn(harness, 'Nombre', 'Yogur entero');
    typeIn(harness, 'Porción del envase (g)', '190');
    harness.detectChanges();

    await click(harness, 'Por porción');
    expect(view(harness).querySelector('legend')?.textContent).toBe('Valores por porción (190 g)');
    typeIn(harness, 'Calorías (kcal)', '100');
    typeIn(harness, 'Proteína (g)', '5');
    typeIn(harness, 'Carbohidratos (g)', '12');
    typeIn(harness, 'Grasas (g)', '3');

    await click(harness, 'Guardar');

    expect(currentUrl()).toBe(catalogUrl);
    expect(error(harness)).toBeUndefined();
    expect(rows(harness)).toEqual(['Yogur entero 52,6 kcal · P 2,6 g · C 6,3 g · G 1,6 g cada 100 g']);
    expect(await foods().get('nuevo')).toMatchObject({
      kcalPer100g: 52.6, proteinPer100g: 2.6, carbsPer100g: 6.3, fatPer100g: 1.6, servingGrams: 190,
    });
  });

  it('no deja cargar valores por porción sin los gramos de la porción y avisa', async () => {
    const harness = await openCatalog(newUrl);
    typeIn(harness, 'Nombre', 'Yogur entero');
    typeIn(harness, 'Porción del envase (g)', '190');
    harness.detectChanges();
    await click(harness, 'Por porción');
    typeIn(harness, 'Calorías (kcal)', '100');
    typeIn(harness, 'Porción del envase (g)', '');
    harness.detectChanges();
    expect(view(harness).textContent).toContain('Poné los gramos de la porción para cargar los valores por porción.');

    await click(harness, 'Guardar');

    expect(currentUrl()).toBe(newUrl);
    expect(error(harness)).toBe(
      'Alimento no válido: para cargar los valores por porción, poné los gramos de la porción',
    );
    expect(await foods().list()).toEqual([]);

    await click(harness, 'Volver');
    expect(rows(harness)).toEqual([]);
    expect(view(harness).textContent).toContain('Todavía no cargaste alimentos.');
  });

  it('vuelve a cada 100 g con la última porción válida y quita el envase sin tocar el código de barras', async () => {
    await seedCatalog({ ...rice, gtin: '4006381333931', servingGrams: 30, servingLabel: '2 galletitas' });
    const harness = await openCatalog(editUrl);

    await click(harness, 'Por porción');
    expect(field(harness, 'Calorías (kcal)').value).toBe('39');

    typeIn(harness, 'Porción del envase (g)', '');
    typeIn(harness, 'Medida casera', '');
    harness.detectChanges();
    expect(view(harness).textContent).toContain('Poné los gramos de la porción para cargar los valores por porción.');
    await click(harness, 'Cada 100 g');
    expect(field(harness, 'Calorías (kcal)').value).toBe('130');
    expect(field(harness, 'Proteína (g)').value).toBe('2,7');
    expect(field(harness, 'Carbohidratos (g)').value).toBe('28');
    expect(field(harness, 'Grasas (g)').value).toBe('0,3');

    await click(harness, 'Guardar');

    expect(currentUrl()).toBe(catalogUrl);
    expect(error(harness)).toBeUndefined();
    const saved = await foods().get('arroz');
    expect(saved).toMatchObject({ gtin: '4006381333931', kcalPer100g: 130, proteinPer100g: 2.7 });
    expect(Object.keys(saved ?? {})).not.toContain('servingGrams');
    expect(Object.keys(saved ?? {})).not.toContain('servingLabel');
  });

  it.each([['30', 130], ['3', 130.2]])(
    'quita la porción de %s g y guarda el mismo canónico sin tocar el código de barras',
    async (serving, kcalPer100g) => {
      await seedCatalog({
        ...rice, gtin: '4006381333931', kcalPer100g, servingGrams: Number(serving), servingLabel: '1 cucharadita',
      });
      await mealStorage().save(riceMeal);
      const harness = await openCatalog(editUrl);

      await click(harness, 'Por porción');
      typeIn(harness, 'Porción del envase (g)', '');
      typeIn(harness, 'Medida casera', '');
      await click(harness, 'Guardar');
      expect(error(harness)).toBe(
        'Alimento no válido: para cargar los valores por porción, poné los gramos de la porción',
      );
      expect(currentUrl()).toBe(editUrl);
      expect(await foods().get('arroz')).toMatchObject({ gtin: '4006381333931', kcalPer100g, servingGrams: Number(serving) });

      await click(harness, 'Cada 100 g');
      await click(harness, 'Guardar');

      expect(currentUrl()).toBe(catalogUrl);
      const saved = await foods().get('arroz');
      expect(saved).toMatchObject({ gtin: '4006381333931', kcalPer100g });
      expect(saved).not.toHaveProperty('servingGrams');
      expect(saved).not.toHaveProperty('servingLabel');
      expect(await savedMeals()).toEqual([riceMeal]);
    },
  );

  it('avisa que la medida casera necesita los gramos de la porción', async () => {
    const harness = await openCatalog(newUrl);
    fill(harness);
    typeIn(harness, 'Medida casera', '2 galletitas');

    await click(harness, 'Guardar');

    expect(currentUrl()).toBe(newUrl);
    expect(error(harness)).toBe('Alimento no válido: la medida casera necesita los gramos de la porción');
    expect(await foods().list()).toEqual([]);
  });
});
