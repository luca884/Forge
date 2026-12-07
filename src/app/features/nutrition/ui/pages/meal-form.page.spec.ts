import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { RouterTestingHarness } from '@angular/router/testing';
import { ForgeDatabaseService } from '@core/db/forge-database.service';
import { localDayId } from '@features/health/domain/local-day';
import { routes } from '../../../../app.routes';
import { DexieFoodRepository } from '../../data/dexie-food.repository';
import {
  PRODUCT_LOOKUP_FETCH,
  type ProductLookupRequestInit,
  type ProductLookupResponse,
} from '../../data/open-food-facts.product-lookup';
import { createFood } from '../../domain/food.entity';
import { click, currentUrl, field, openCatalog, rice, riceSummary, searchBarcode, seedCatalog, typeIn, view } from './catalog.testing';
import { alertText, chooseFood, editDay, enterFood, foodCatalog, moment, newMealUrl, openFoodPicker, savedMeals, setupMealForm } from './meal-form.testing';

@Component({ selector: 'fg-test-health', standalone: true, template: '<h1>Salud</h1>' })
class TestHealthPage {}

const chicken = createFood({
  ...rice, id: 'nuevo', name: 'Pollo', kcalPer100g: 165, proteinPer100g: 31, carbsPer100g: 0, fatPer100g: 3.6,
});
const biscuits = createFood({
  ...rice, id: 'galletitas', name: 'Galletitas', kcalPer100g: 400, proteinPer100g: 6,
  carbsPer100g: 60, fatPer100g: 12, servingGrams: 30, servingLabel: '2 galletitas',
});
const bulkCereals = createFood({
  ...rice, id: 'cereales', name: 'Cereales', kcalPer100g: 370, proteinPer100g: 8,
  carbsPer100g: 80, fatPer100g: 3, servingGrams: 40,
});
const gramsError = 'Comida no válida: los gramos deben ser mayores a 0 y de hasta 10000';

describe('MealFormPage: new meal', () => {
  setupMealForm();

  it('defaults to the local day and the moment corresponding to the local hour', async () => {
    const clock = jest.spyOn(Date.prototype, 'getHours').mockReturnValue(15);
    try {
      const page = await openCatalog(newMealUrl);
      const day = field(page, 'Día');
      expect(day.type).toBe('date');
      expect(day.value).toBe(localDayId(new Date()));
      expect(day.max).toBe(day.value);
      expect(moment(page).value).toBe('teaTime');
      expect([...moment(page).options].map((option) => option.text)).toEqual([
        'Desayuno', 'Almuerzo', 'Merienda', 'Cena', 'Snack',
      ]);
    } finally {
      clock.mockRestore();
    }
  });

  it('preselects day and moment, previews 50 g of rice and keeps a copy of the food values', async () => {
    await seedCatalog(rice);
    const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=dinner`);
    expect(field(page, 'Día').value).toBe(editDay);
    expect(moment(page).value).toBe('dinner');
    await chooseFood(page, 'Arroz');
    expect(view(page).querySelector('fg-food-picker section [role="status"]')?.textContent).toContain(riceSummary);
    expect(field(page, 'Gramos').inputMode).toBe('decimal');
    typeIn(page, 'Gramos', '50,0');
    page.detectChanges();
    expect(view(page).textContent).toContain('Aporta: 65 kcal · P 1,4 g · C 14 g · G 0,2 g');
    await click(page, 'Guardar');
    expect(currentUrl()).toBe(`/nutrition?day=${editDay}`);
    expect(view(page).textContent).toContain('Arroz · 50 g · 65 kcal');

    await seedCatalog({ ...rice, name: 'Otro arroz', kcalPer100g: 150, proteinPer100g: 4, carbsPer100g: 30, fatPer100g: 1 });
    expect(await savedMeals()).toEqual([{
      id: 'nuevo', foodId: 'arroz', foodName: 'Arroz', day: editDay, meal: 'dinner', grams: 50,
      kcalPer100g: 130, proteinPer100g: 2.7, carbsPer100g: 28, fatPer100g: 0.3, updatedAt: expect.any(Number),
    }]);
  });

  it('previews 100 g of chicken entered inline and saves the food then the linked meal', async () => {
    const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=lunch`);
    await enterFood(page, 'Pollo');
    typeIn(page, 'Gramos', '100');
    page.detectChanges();
    expect(view(page).textContent).toContain('Aporta: 165 kcal · P 31 g · C 0 g · G 3,6 g');
    expect(await foodCatalog().list()).toEqual([]);
    expect(await savedMeals()).toEqual([]);
    await click(page, 'Guardar');
    expect(currentUrl()).toBe(`/nutrition?day=${editDay}`);
    expect(await foodCatalog().list()).toEqual([{ ...chicken, updatedAt: expect.any(Number) }]);
    expect(await savedMeals()).toEqual([{
      id: 'nuevo', foodId: chicken.id, foodName: chicken.name, day: editDay, meal: 'lunch', grams: 100,
      kcalPer100g: 165, proteinPer100g: 31, carbsPer100g: 0, fatPer100g: 3.6, updatedAt: expect.any(Number),
    }]);
  });

  it.each(['0', ''])('rejects invalid grams "%s" with the domain message and saves nothing', async (grams) => {
    const page = await openCatalog(newMealUrl);
    await enterFood(page, 'Pollo');
    typeIn(page, 'Gramos', grams);
    await click(page, 'Guardar');
    expect(alertText(page)).toBe(gramsError);
    expect(currentUrl()).toBe(newMealUrl);
    expect(await savedMeals()).toEqual([]);
    expect(await foodCatalog().list()).toEqual([]);
  });

  it.each([
    ['Pollo', '-1', 'Alimento no válido: los valores no pueden ser negativos ni vacíos'],
    ['ARROZ', '165', 'Ya tenés un alimento con ese nombre.'],
  ])('rejects inline food %s with kcal %s and changes neither store', async (name, kcal, error) => {
    await seedCatalog(rice);
    const page = await openCatalog(newMealUrl);
    await enterFood(page, name, kcal);
    typeIn(page, 'Gramos', '100');
    await click(page, 'Guardar');
    expect(alertText(page)).toBe(error);
    expect(currentUrl()).toBe(newMealUrl);
    expect(await savedMeals()).toEqual([]);
    expect(await foodCatalog().list()).toEqual([createFood(rice)]);
  });

  it('arranca en una porción del envase y registra su fracción con coma decimal', async () => {
    await seedCatalog(biscuits);
    const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=dinner`);

    await chooseFood(page, 'Galletitas');
    const card = view(page).querySelector('fg-food-picker section [role="status"]')!;
    expect(card.textContent).toContain('Alimento elegido');
    expect([...card.querySelectorAll('p')].map((line) => line.textContent?.trim())).toEqual(['Galletitas']);
    expect(field(page, 'Porciones').value).toBe('1');
    expect(view(page).textContent).toContain('2 galletitas · 30 g');
    expect(view(page).textContent).toContain('Aporta: 120 kcal · P 1,8 g · C 18 g · G 3,6 g');

    typeIn(page, 'Porciones', '0,5');
    page.detectChanges();
    expect(field(page, 'Porciones').inputMode).toBe('decimal');
    expect(view(page).textContent).toContain('Aporta: 60 kcal · P 0,9 g · C 9 g · G 1,8 g');
    await click(page, 'Guardar');

    expect(currentUrl()).toBe(`/nutrition?day=${editDay}`);
    expect(await savedMeals()).toEqual([{
      id: 'nuevo', foodId: 'galletitas', foodName: 'Galletitas', day: editDay, meal: 'dinner', grams: 15,
      kcalPer100g: 400, proteinPer100g: 6, carbsPer100g: 60, fatPer100g: 12, updatedAt: expect.any(Number),
    }]);
  });

  it('pasa de porciones a gramos medidos sin reinterpretar la cantidad', async () => {
    await seedCatalog(bulkCereals);
    const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=dinner`);
    await chooseFood(page, 'Cereales');
    expect(field(page, 'Porciones').value).toBe('1');

    typeIn(page, 'Porciones', '0,5');
    page.detectChanges();
    await click(page, 'Gramos');
    const grams = field(page, 'Gramos');
    expect(grams.value).toBe('20');
    expect(grams.ownerDocument.activeElement).toBe(grams);
    expect([grams.selectionStart, grams.selectionEnd]).toEqual([0, 2]);

    typeIn(page, 'Gramos', '45');
    page.detectChanges();
    expect(view(page).textContent).toContain('Aporta: 166,5 kcal · P 3,6 g · C 36 g · G 1,4 g');
    await click(page, 'Guardar');

    expect(currentUrl()).toBe(`/nutrition?day=${editDay}`);
    expect(await savedMeals()).toEqual([{
      id: 'nuevo', foodId: 'cereales', foodName: 'Cereales', day: editDay, meal: 'dinner', grams: 45,
      kcalPer100g: 370, proteinPer100g: 8, carbsPer100g: 80, fatPer100g: 3, updatedAt: expect.any(Number),
    }]);
  });

  it('con un alimento sin porción del envase sigue pidiendo gramos', async () => {
    await seedCatalog(rice);
    const page = await openCatalog(newMealUrl);

    await chooseFood(page, 'Arroz');
    expect(field(page, 'Gramos').value).toBe('');
    expect(view(page).textContent).not.toContain('Porciones');
  });

  it('carga el alimento nuevo con su porción del envase y registra los gramos medidos', async () => {
    const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=lunch`);
    await enterFood(page, 'Pollo');
    typeIn(page, 'Porción del envase (g)', '100');
    typeIn(page, 'Medida casera', '1 pechuga');
    typeIn(page, 'Gramos', '150');
    page.detectChanges();
    expect(view(page).textContent).toContain('Aporta: 247,5 kcal · P 46,5 g · C 0 g · G 5,4 g');

    await click(page, 'Guardar');

    expect(currentUrl()).toBe(`/nutrition?day=${editDay}`);
    expect(await foodCatalog().list()).toEqual([
      { ...chicken, servingGrams: 100, servingLabel: '1 pechuga', updatedAt: expect.any(Number) },
    ]);
    expect(await savedMeals()).toEqual([{
      id: 'nuevo', foodId: chicken.id, foodName: chicken.name, day: editDay, meal: 'lunch', grams: 150,
      kcalPer100g: 165, proteinPer100g: 31, carbsPer100g: 0, fatPer100g: 3.6, updatedAt: expect.any(Number),
    }]);
  });

  it('conserva la cantidad exacta al ir y volver entre porciones y gramos', async () => {
    await seedCatalog(biscuits);
    const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=dinner`);
    await chooseFood(page, 'Galletitas');

    typeIn(page, 'Porciones', '0,25');
    page.detectChanges();
    expect(view(page).textContent).toContain('Aporta: 30 kcal · P 0,5 g · C 4,5 g · G 0,9 g');

    await click(page, 'Gramos');
    expect(field(page, 'Gramos').value).toBe('7,5');

    await click(page, 'Porciones');
    expect(field(page, 'Porciones').value).toBe('0,25');
    expect(view(page).textContent).toContain('= 7,5 g');

    await click(page, 'Guardar');
    expect(await savedMeals()).toEqual([{
      id: 'nuevo', foodId: 'galletitas', foodName: 'Galletitas', day: editDay, meal: 'dinner', grams: 7.5,
      kcalPer100g: 400, proteinPer100g: 6, carbsPer100g: 60, fatPer100g: 12, updatedAt: expect.any(Number),
    }]);
  });

  it('una división que no termina no mueve los gramos medidos', async () => {
    await seedCatalog(biscuits);
    const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=dinner`);
    await chooseFood(page, 'Galletitas');
    await click(page, 'Gramos');

    typeIn(page, 'Gramos', '50');
    page.detectChanges();
    await click(page, 'Porciones');
    expect(field(page, 'Porciones').value).toBe('1,667');
    expect(view(page).textContent).toContain('= 50 g');

    await click(page, 'Gramos');
    expect(field(page, 'Gramos').value).toBe('50');
    await click(page, 'Guardar');
    expect((await savedMeals())[0]?.grams).toBe(50);
  });

  it.each([['30', '0,5', '15'], ['300', '', '50'], ['100', '2', '200']])(
    'si el alimento nuevo pierde su porción de %s g, los gramos medidos no derivan',
    async (serving, portion, grams) => {
      const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=lunch`);
      await enterFood(page, 'Pollo');
      typeIn(page, 'Porción del envase (g)', serving);
      if (portion === '') typeIn(page, 'Gramos', grams);
      page.detectChanges();
      await click(page, 'Porciones');
      if (portion !== '') typeIn(page, 'Porciones', portion);
      page.detectChanges();
      expect(view(page).textContent).toContain(`= ${grams} g`);

      typeIn(page, 'Porción del envase (g)', '');
      page.detectChanges();
      expect(field(page, 'Gramos').value).toBe(grams);
      expect(view(page).textContent).not.toContain('Porciones');
      await click(page, 'Guardar');

      expect(currentUrl()).toBe(`/nutrition?day=${editDay}`);
      const [saved] = await foodCatalog().list();
      expect(saved).toEqual({ ...chicken, updatedAt: expect.any(Number) });
      expect(saved).not.toHaveProperty('servingGrams');
      expect(saved).not.toHaveProperty('servingLabel');
      expect((await savedMeals())[0]?.grams).toBe(Number(grams));
    },
  );

  it('al editar la porción a mano, la vuelta a gramos usa la última porción válida', async () => {
    const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=lunch`);
    await enterFood(page, 'Pollo');
    typeIn(page, 'Porción del envase (g)', '300');
    typeIn(page, 'Gramos', '50');
    page.detectChanges();
    await click(page, 'Porciones');
    expect(field(page, 'Porciones').value).toBe('0,167');
    expect(view(page).textContent).toContain('= 50 g');

    typeIn(page, 'Porciones', '0,2');
    page.detectChanges();
    expect(view(page).textContent).toContain('= 60 g');

    typeIn(page, 'Porción del envase (g)', '');
    page.detectChanges();
    expect(field(page, 'Gramos').value).toBe('60');
  });

  it('no inventa una cantidad cuando lo escrito no es un número', async () => {
    await seedCatalog(biscuits);
    const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=dinner`);
    await chooseFood(page, 'Galletitas');

    typeIn(page, 'Porciones', 'dos');
    page.detectChanges();
    expect(view(page).textContent).not.toContain('Aporta:');

    await click(page, 'Gramos');
    expect(field(page, 'Gramos').value).toBe('');
    await click(page, 'Guardar');
    expect(alertText(page)).toBe(gramsError);
    expect(await savedMeals()).toEqual([]);
  });

  it('rejects a future day before creating food or meal', async () => {
    const page = await openCatalog(newMealUrl);
    await enterFood(page, 'Pollo');
    typeIn(page, 'Día', '9999-12-31');
    typeIn(page, 'Gramos', '100');
    await click(page, 'Guardar');
    expect(alertText(page)).toBe('La fecha no puede ser futura.');
    expect(currentUrl()).toBe(newMealUrl);
    expect(await foodCatalog().list()).toEqual([]);
    expect(await savedMeals()).toEqual([]);
  });
});

describe('MealFormPage: código de barras del envase', () => {
  const GTIN = '7790895000782';
  const product = {
    status: 1,
    product: {
      product_name: 'Galletitas de agua',
      brands: 'Vento',
      serving_quantity: 30,
      serving_size: '2 galletitas (30 g)',
      nutriments: { 'energy-kcal_100g': 420, proteins_100g: 9.5, carbohydrates_100g: 72, fat_100g: 12 },
    },
  };

  function answerOf(body: unknown, status = 200): () => Promise<ProductLookupResponse> {
    return () => Promise.resolve({ ok: status >= 200 && status < 400, status, json: () => Promise.resolve(body) });
  }

  let sent: string[];
  let answer: () => Promise<ProductLookupResponse>;

  beforeEach(async () => {
    sent = [];
    answer = answerOf(product);
    TestBed.configureTestingModule({
      providers: [
        DexieFoodRepository,
        {
          provide: PRODUCT_LOOKUP_FETCH,
          useValue: (url: string, _init: ProductLookupRequestInit) => {
            sent.push(url);
            return answer();
          },
        },
        provideRouter([
          ...routes.filter(({ path }) => path === 'nutrition'),
          { path: 'health', component: TestHealthPage },
        ]),
      ],
    });
    await TestBed.inject(ForgeDatabaseService).open();
  });

  afterEach(async () => {
    const db = TestBed.inject(ForgeDatabaseService);
    db.close();
    await db.delete();
  });

  async function until(page: RouterTestingHarness, done: () => boolean): Promise<void> {
    const deadline = Date.now() + 2000;
    while (!done()) {
      if (Date.now() > deadline) throw new Error(`No se llegó a tiempo (${currentUrl()})`);
      page.detectChanges();
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }
    page.detectChanges();
  }

  async function searchCode(page: RouterTestingHarness, code: string): Promise<void> {
    typeIn(page, 'Código de barras', code);
    await searchBarcode(page);
  }

  it('el código que ya está en el catálogo elige ese alimento sin cambiar nada guardado', async () => {
    const biscuitsWithCode = createFood({ ...biscuits, gtin: GTIN });
    await seedCatalog(biscuitsWithCode);
    const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=lunch`);

    await searchCode(page, GTIN);
    await until(page, () => view(page).textContent?.includes('Porción del envase: 2 galletitas · 30 g') === true);

    expect(sent).toEqual([]);
    expect(field(page, 'Porciones').value).toBe('1');
    expect(view(page).textContent).toContain('Aporta: 120 kcal · P 1,8 g · C 18 g · G 3,6 g');

    await click(page, 'Guardar');

    expect(currentUrl()).toBe(`/nutrition?day=${editDay}`);
    expect(await foodCatalog().list()).toEqual([biscuitsWithCode]);
    expect((await savedMeals())[0]).toMatchObject({ foodId: biscuitsWithCode.id, grams: 30 });
  });

  it('lo que llega del proveedor precarga el alimento nuevo y no se lleva los gramos escritos', async () => {
    const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=lunch`);
    typeIn(page, 'Gramos', '80');
    page.detectChanges();

    await searchCode(page, GTIN);
    await until(page, () => view(page).textContent?.includes(`Código de barras: ${GTIN}`) === true);

    expect(field(page, 'Nombre').value).toBe('Galletitas de agua (Vento)');
    expect(field(page, 'Calorías (kcal)').value).toBe('420');
    expect(field(page, 'Proteína (g)').value).toBe('9,5');
    expect(field(page, 'Porción del envase (g)').value).toBe('30');
    expect(field(page, 'Medida casera').value).toBe('2 galletitas (30 g)');
    expect(field(page, 'Gramos').value).toBe('80');
    expect(view(page).textContent).toContain(`Código de barras: ${GTIN}`);
    expect(await foodCatalog().list()).toEqual([]);
    expect(await savedMeals()).toEqual([]);

    await click(page, 'Guardar');

    expect(currentUrl()).toBe(`/nutrition?day=${editDay}`);
    expect(await foodCatalog().list()).toMatchObject([
      { name: 'Galletitas de agua (Vento)', gtin: GTIN, servingGrams: 30, kcalPer100g: 420 },
    ]);
    expect((await savedMeals())[0]).toMatchObject({ grams: 80, kcalPer100g: 420 });
    expect(sent).toHaveLength(1);
  });

  it('si no hay coincidencia sigue a mano con el código puesto y no guarda hasta Guardar', async () => {
    answer = answerOf({ status: 0 });
    const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=lunch`);

    await searchCode(page, ` ${GTIN} `);
    await until(page, () =>
      view(page).textContent?.includes('Ese código no está en Open Food Facts. Cargá el alimento a mano.') === true);
    expect(await foodCatalog().list()).toEqual([]);

    await click(page, 'Cargar el alimento a mano');
    await until(page, () => view(page).textContent?.includes(`Código de barras: ${GTIN}`) === true);

    expect(field(page, 'Nombre').value).toBe('');
    expect(field(page, 'Calorías (kcal)').value).toBe('');
    expect(field(page, 'Porción del envase (g)').value).toBe('');
    expect(await foodCatalog().list()).toEqual([]);

    typeIn(page, 'Nombre', 'Galletitas');
    typeIn(page, 'Calorías (kcal)', '165');
    typeIn(page, 'Proteína (g)', '31');
    typeIn(page, 'Carbohidratos (g)', '0');
    typeIn(page, 'Grasas (g)', '3,6');
    typeIn(page, 'Gramos', '60');
    await click(page, 'Guardar');

    expect(currentUrl()).toBe(`/nutrition?day=${editDay}`);
    expect(await foodCatalog().list()).toMatchObject([{ name: 'Galletitas', gtin: GTIN }]);
    expect((await savedMeals())[0]).toMatchObject({ grams: 60 });
  });

  it('un borrador que no cierra no guarda nada: avisa con la validación de siempre', async () => {
    answer = answerOf({
      status: 1,
      product: {
        product_name: 'Mezcla rara',
        nutriments: { 'energy-kcal_100g': 300, proteins_100g: 60, carbohydrates_100g: 60, fat_100g: 10 },
      },
    });
    const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=lunch`);

    await searchCode(page, GTIN);
    await until(page, () => view(page).textContent?.includes(`Código de barras: ${GTIN}`) === true);
    typeIn(page, 'Gramos', '50');
    await click(page, 'Guardar');

    expect(alertText(page)).toBe(
      'Alimento no válido: proteína, carbohidratos y grasas no pueden sumar más de 100 g cada 100 g',
    );
    expect(await foodCatalog().list()).toEqual([]);
    expect(await savedMeals()).toEqual([]);
  });
});

describe('MealFormPage: el código no pisa lo que ya se está cargando', () => {
  const GTIN = '7790895000782';
  const OTHER_GTIN = '4006381333931';
  const productWarning = (gtin: string) =>
    `Ya estás cargando un alimento. El producto del código ${gtin} lo reemplazaría con sus valores y su código de barras.`;
  const manualWarning = (gtin: string) =>
    `Ya estás cargando un alimento. El código ${gtin} reemplazaría el código que le habías puesto.`;
  const localWarning = (name: string) =>
    `Ya estás cargando un alimento. «${name}» ya está en tu catálogo y lo reemplazaría.`;
  const notFound = 'Ese código no está en Open Food Facts. Cargá el alimento a mano.';
  const sparseProduct = { status: 1, product: { product_name: 'Otro producto', brands: 'Marca' } };
  const product = {
    status: 1,
    product: {
      product_name: 'Galletitas de agua',
      brands: 'Vento',
      serving_quantity: 30,
      serving_size: '2 galletitas (30 g)',
      nutriments: { 'energy-kcal_100g': 420, proteins_100g: 9.5, carbohydrates_100g: 72, fat_100g: 12 },
    },
  };

  let answer: () => Promise<ProductLookupResponse>;

  beforeEach(async () => {
    answer = () => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(product) });
    TestBed.configureTestingModule({
      providers: [
        DexieFoodRepository,
        {
          provide: PRODUCT_LOOKUP_FETCH,
          useValue: (_url: string, _init: ProductLookupRequestInit) => answer(),
        },
        provideRouter([
          ...routes.filter(({ path }) => path === 'nutrition'),
          { path: 'health', component: TestHealthPage },
        ]),
      ],
    });
    await TestBed.inject(ForgeDatabaseService).open();
  });

  afterEach(async () => {
    const db = TestBed.inject(ForgeDatabaseService);
    db.close();
    await db.delete();
  });

  async function until(page: RouterTestingHarness, done: () => boolean): Promise<void> {
    const deadline = Date.now() + 2000;
    while (!done()) {
      if (Date.now() > deadline) throw new Error(`No se llegó a tiempo (${currentUrl()})`);
      page.detectChanges();
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }
    page.detectChanges();
  }

  async function searchCode(page: RouterTestingHarness, code: string): Promise<void> {
    typeIn(page, 'Código de barras', code);
    await searchBarcode(page);
  }

  function answerBody(body: unknown): void {
    answer = () => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) });
  }

  async function startInlineFood(page: RouterTestingHarness): Promise<void> {
    await openFoodPicker(page);
    await click(page, 'No lo encuentro: cargar alimento nuevo');
    typeIn(page, 'Nombre', 'Mi pollo');
    typeIn(page, 'Calorías (kcal)', '165');
    typeIn(page, 'Proteína (g)', '31');
    typeIn(page, 'Carbohidratos (g)', '0');
    typeIn(page, 'Grasas (g)', '3,6');
  }

  it('un producto encontrado no reemplaza en silencio el alimento que se está cargando', async () => {
    const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=lunch`);
    await startInlineFood(page);
    typeIn(page, 'Gramos', '100');

    await searchCode(page, GTIN);
    await until(page, () => view(page).textContent?.includes(productWarning(GTIN)) === true);

    expect(field(page, 'Nombre').value).toBe('Mi pollo');
    expect(field(page, 'Calorías (kcal)').value).toBe('165');
    expect(field(page, 'Gramos').value).toBe('100');
    expect(view(page).textContent).toContain(productWarning(GTIN));
    expect(view(page).textContent).not.toContain(`Código de barras: ${GTIN}`);
    expect(await foodCatalog().list()).toEqual([]);

    await click(page, 'Seguir con lo que cargué');

    expect(field(page, 'Nombre').value).toBe('Mi pollo');
    expect(field(page, 'Calorías (kcal)').value).toBe('165');
    expect(view(page).textContent).not.toContain(`Código de barras: ${GTIN}`);
    expect(view(page).textContent).not.toContain('Reemplazar lo que cargué');

    await click(page, 'Guardar');

    expect(currentUrl()).toBe(`/nutrition?day=${editDay}`);
    const [saved] = await foodCatalog().list();
    expect(saved).toMatchObject({ name: 'Mi pollo', kcalPer100g: 165, proteinPer100g: 31 });
    expect(saved).not.toHaveProperty('gtin');
    expect((await savedMeals())[0]).toMatchObject({ foodName: 'Mi pollo', grams: 100 });
  });

  it('reemplaza lo cargado solo cuando se lo pide explícitamente', async () => {
    const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=lunch`);
    await startInlineFood(page);
    typeIn(page, 'Gramos', '100');

    await searchCode(page, GTIN);
    await until(page, () => view(page).textContent?.includes(productWarning(GTIN)) === true);
    await click(page, 'Reemplazar lo que cargué');

    expect(field(page, 'Nombre').value).toBe('Galletitas de agua (Vento)');
    expect(field(page, 'Calorías (kcal)').value).toBe('420');
    expect(field(page, 'Proteína (g)').value).toBe('9,5');
    expect(field(page, 'Gramos').value).toBe('100');
    expect(view(page).textContent).toContain(`Código de barras: ${GTIN}`);
    expect(await foodCatalog().list()).toEqual([]);

    await click(page, 'Guardar');

    expect(currentUrl()).toBe(`/nutrition?day=${editDay}`);
    expect(await foodCatalog().list()).toMatchObject([
      { name: 'Galletitas de agua (Vento)', gtin: GTIN, kcalPer100g: 420 },
    ]);
    expect((await savedMeals())[0]).toMatchObject({ grams: 100, kcalPer100g: 420 });
  });

  it('el código que ya está en el catálogo no pisa los gramos que se escribieron', async () => {
    const biscuitsWithCode = createFood({ ...biscuits, gtin: GTIN });
    await seedCatalog(biscuitsWithCode);
    const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=lunch`);
    typeIn(page, 'Gramos', '50');
    page.detectChanges();

    await searchCode(page, GTIN);
    await until(page, () => view(page).textContent?.includes('Porción del envase: 2 galletitas · 30 g') === true);

    expect(field(page, 'Gramos').value).toBe('50');
    expect(view(page).textContent).toContain('Aporta: 200 kcal · P 3 g · C 30 g · G 6 g');

    await click(page, 'Guardar');

    expect(currentUrl()).toBe(`/nutrition?day=${editDay}`);
    expect((await savedMeals())[0]).toMatchObject({ foodId: biscuitsWithCode.id, grams: 50 });
    expect(await foodCatalog().list()).toEqual([biscuitsWithCode]);
  });

  it('editar el código descarta la propuesta que estaba esperando, y una búsqueda nueva tampoco la aplica', async () => {
    const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=lunch`);
    await startInlineFood(page);
    typeIn(page, 'Gramos', '100');

    await searchCode(page, GTIN);
    await until(page, () => view(page).textContent?.includes(productWarning(GTIN)) === true);

    // Se corrige el código sin volver a buscar: la propuesta de A ya no vale.
    typeIn(page, 'Código de barras', OTHER_GTIN);
    page.detectChanges();
    expect(view(page).textContent).not.toContain(productWarning(GTIN));
    expect(view(page).textContent).not.toContain('Reemplazar lo que cargué');
    expect(field(page, 'Nombre').value).toBe('Mi pollo');

    // Una búsqueda nueva con un código que no está tampoco trae nada de A, y la carga manual toma B.
    answerBody({ status: 0 });
    await searchBarcode(page);
    await until(page, () => view(page).textContent?.includes(notFound) === true);

    expect(view(page).textContent).not.toContain(productWarning(GTIN));
    expect(field(page, 'Nombre').value).toBe('Mi pollo');
    expect(view(page).textContent).not.toContain(`Código de barras: ${GTIN}`);

    await click(page, 'Cargar el alimento a mano');
    await until(page, () => view(page).textContent?.includes(`Código de barras: ${OTHER_GTIN}`) === true);

    expect(field(page, 'Nombre').value).toBe('Mi pollo');
    expect(view(page).textContent).not.toContain(`Código de barras: ${GTIN}`);
  });

  it('un código que ya está en el catálogo no pisa el alimento que se está cargando', async () => {
    await seedCatalog({ ...rice, gtin: OTHER_GTIN });
    const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=lunch`);
    await startInlineFood(page);
    typeIn(page, 'Gramos', '100');

    await searchCode(page, OTHER_GTIN);
    await until(page, () => view(page).textContent?.includes(localWarning('Arroz')) === true);

    expect(field(page, 'Nombre').value).toBe('Mi pollo');
    expect(await foodCatalog().list()).toHaveLength(1);

    await click(page, 'Seguir con lo que cargué');

    expect(field(page, 'Nombre').value).toBe('Mi pollo');
    await click(page, 'Guardar');

    expect(currentUrl()).toBe(`/nutrition?day=${editDay}`);
    // El catálogo lista por `nameKey`: el inventario exacto se afirma ordenado, con sus dos filas.
    const inventory = await foodCatalog().list();
    expect(inventory.map((food) => food.nameKey)).toEqual(['arroz', 'mi pollo']);
    expect(inventory).toHaveLength(2);
    expect(inventory[0]).toEqual(createFood({ ...rice, gtin: OTHER_GTIN }));
    const saved = inventory[1];
    expect(saved).toEqual({
      id: 'nuevo', name: 'Mi pollo', nameKey: 'mi pollo',
      kcalPer100g: 165, proteinPer100g: 31, carbsPer100g: 0, fatPer100g: 3.6,
      updatedAt: expect.any(Number),
    });
    expect((await savedMeals())[0]).toMatchObject({ foodName: 'Mi pollo', grams: 100 });
  });

  it('con permiso, el código del catálogo reemplaza el alimento cargado y el selector lo muestra', async () => {
    const other = createFood({ ...rice, id: 'otro', name: 'Otro' });
    await seedCatalog(other, { ...rice, gtin: OTHER_GTIN });
    const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=lunch`);
    await chooseFood(page, 'Otro');
    await startInlineFood(page);
    typeIn(page, 'Gramos', '100');

    await searchCode(page, OTHER_GTIN);
    await until(page, () => view(page).textContent?.includes(localWarning('Arroz')) === true);
    await click(page, 'Reemplazar lo que cargué');

    expect(view(page).querySelector('fg-food-picker p')?.textContent?.trim()).toBe('Arroz');
    expect(field(page, 'Gramos').value).toBe('100');

    await click(page, 'Guardar');

    expect(currentUrl()).toBe(`/nutrition?day=${editDay}`);
    expect((await savedMeals())[0]).toMatchObject({ foodId: 'arroz', foodName: 'Arroz', grams: 100 });
    // Mismo inventario exacto, en el orden por `nameKey` con el que el catálogo lo devuelve.
    expect(await foodCatalog().list()).toEqual([createFood({ ...rice, gtin: OTHER_GTIN }), other]);
  });

  it('el selector muestra el alimento que eligió el código', async () => {
    const other = createFood({ ...rice, id: 'otro', name: 'Otro' });
    await seedCatalog(other, { ...rice, gtin: OTHER_GTIN });
    const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=lunch`);
    await chooseFood(page, 'Otro');
    expect(view(page).querySelector('fg-food-picker p')?.textContent?.trim()).toBe('Otro');

    await searchCode(page, OTHER_GTIN);
    await until(page, () => view(page).querySelector('fg-food-picker p')?.textContent?.trim() === 'Arroz');

    typeIn(page, 'Gramos', '50');
    await click(page, 'Guardar');

    expect((await savedMeals())[0]).toMatchObject({ foodId: 'arroz', foodName: 'Arroz', grams: 50 });
  });

  it('al cambiar de producto se conservan los gramos medidos, no el conteo de porciones', async () => {
    const yogurt = createFood({ ...rice, id: 'yogur', name: 'Yogur', servingGrams: 300, servingLabel: '1 pote' });
    await seedCatalog(yogurt, { ...biscuits, gtin: OTHER_GTIN });
    const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=lunch`);
    await chooseFood(page, 'Yogur');
    expect(field(page, 'Porciones').value).toBe('1');
    typeIn(page, 'Porciones', '0,5');
    page.detectChanges();
    expect(view(page).textContent).toContain('= 150 g');

    await searchCode(page, OTHER_GTIN);
    await until(page, () => view(page).textContent?.includes('Porción del envase: 2 galletitas · 30 g') === true);

    expect(field(page, 'Gramos').value).toBe('150');
    expect(view(page).textContent).toContain('Aporta: 600 kcal · P 9 g · C 90 g · G 18 g');

    await click(page, 'Guardar');

    expect(currentUrl()).toBe(`/nutrition?day=${editDay}`);
    expect((await savedMeals())[0]).toMatchObject({ foodId: 'galletitas', grams: 150 });
  });

  it('los 50 g medidos con un envase de 300 g siguen siendo 50 g con uno de 30 g', async () => {
    const yogurt = createFood({ ...rice, id: 'yogur', name: 'Yogur', servingGrams: 300, servingLabel: '1 pote' });
    await seedCatalog(yogurt, { ...biscuits, gtin: OTHER_GTIN });
    const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=lunch`);
    await chooseFood(page, 'Yogur');
    await click(page, 'Gramos');
    expect(field(page, 'Gramos').value).toBe('300');
    typeIn(page, 'Gramos', '50');
    page.detectChanges();

    await searchCode(page, OTHER_GTIN);
    await until(page, () => view(page).textContent?.includes('Porción del envase: 2 galletitas · 30 g') === true);

    expect(field(page, 'Gramos').value).toBe('50');
    await click(page, 'Guardar');

    expect((await savedMeals())[0]).toMatchObject({ foodId: 'galletitas', grams: 50 });
  });

  it('un producto nuevo con porción del envase arranca en una porción', async () => {
    const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=lunch`);

    await searchCode(page, GTIN);
    await until(page, () => view(page).textContent?.includes(`Código de barras: ${GTIN}`) === true);

    expect(field(page, 'Porciones').value).toBe('1');
    expect(view(page).textContent).toContain('= 30 g');
    expect(view(page).textContent).toContain('Aporta: 126 kcal · P 2,9 g · C 21,6 g · G 3,6 g');

    await click(page, 'Guardar');

    expect(currentUrl()).toBe(`/nutrition?day=${editDay}`);
    expect((await savedMeals())[0]).toMatchObject({ grams: 30 });
  });

  it('un código nuevo sin producto no se queda con los valores del anterior', async () => {
    const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=lunch`);
    await searchCode(page, GTIN);
    await until(page, () => view(page).textContent?.includes(`Código de barras: ${GTIN}`) === true);
    expect(field(page, 'Nombre').value).toBe('Galletitas de agua (Vento)');

    answerBody({ status: 0 });
    await searchCode(page, OTHER_GTIN);
    await until(page, () => view(page).textContent?.includes(notFound) === true);
    await click(page, 'Cargar el alimento a mano');
    await until(page, () => view(page).textContent?.includes(manualWarning(OTHER_GTIN)) === true);

    expect(field(page, 'Nombre').value).toBe('Galletitas de agua (Vento)');

    await click(page, 'Reemplazar lo que cargué');

    expect(field(page, 'Nombre').value).toBe('');
    expect(field(page, 'Calorías (kcal)').value).toBe('');
    expect(field(page, 'Porción del envase (g)').value).toBe('');
    expect(view(page).textContent).toContain(`Código de barras: ${OTHER_GTIN}`);
    expect(view(page).textContent).not.toContain(`Código de barras: ${GTIN}`);
  });

  it('seguir con lo que cargué conserva el producto y su código anterior', async () => {
    const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=lunch`);
    await searchCode(page, GTIN);
    await until(page, () => view(page).textContent?.includes(`Código de barras: ${GTIN}`) === true);

    answerBody({ status: 0 });
    await searchCode(page, OTHER_GTIN);
    await until(page, () => view(page).textContent?.includes(notFound) === true);
    await click(page, 'Cargar el alimento a mano');
    await until(page, () => view(page).textContent?.includes(manualWarning(OTHER_GTIN)) === true);
    await click(page, 'Seguir con lo que cargué');

    expect(field(page, 'Nombre').value).toBe('Galletitas de agua (Vento)');
    expect(view(page).textContent).toContain(`Código de barras: ${GTIN}`);
    expect(view(page).textContent).not.toContain(`Código de barras: ${OTHER_GTIN}`);
  });

  it('al reemplazar, los valores del producto anterior no se mezclan con un producto que trae poco', async () => {
    const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=lunch`);
    typeIn(page, 'Gramos', '100');
    await searchCode(page, GTIN);
    await until(page, () => view(page).textContent?.includes(`Código de barras: ${GTIN}`) === true);
    expect(field(page, 'Calorías (kcal)').value).toBe('420');
    expect(field(page, 'Porción del envase (g)').value).toBe('30');

    answerBody(sparseProduct);
    await searchCode(page, OTHER_GTIN);
    await until(page, () => view(page).textContent?.includes(productWarning(OTHER_GTIN)) === true);
    await click(page, 'Reemplazar lo que cargué');

    expect(field(page, 'Nombre').value).toBe('Otro producto (Marca)');
    expect(field(page, 'Calorías (kcal)').value).toBe('');
    expect(field(page, 'Proteína (g)').value).toBe('');
    expect(field(page, 'Porción del envase (g)').value).toBe('');
    expect(field(page, 'Medida casera').value).toBe('');
    expect(field(page, 'Gramos').value).toBe('100');
    expect(view(page).textContent).toContain(`Código de barras: ${OTHER_GTIN}`);
  });
});
