import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { RouterTestingHarness } from '@angular/router/testing';
import { ForgeDatabaseService } from '@core/db/forge-database.service';
import { routes } from '../../../../app.routes';
import { DexieFoodRepository } from '../../data/dexie-food.repository';
import {
  PRODUCT_LOOKUP_FETCH,
  type ProductLookupRequestInit,
  type ProductLookupResponse,
} from '../../data/open-food-facts.product-lookup';
import { click, currentUrl, field, openCatalog, renderCatalog, rice, riceSummary, rows, searchBarcode, seedCatalog, setupCatalog, typeIn, view } from './catalog.testing';

const catalogUrl = '/nutrition/foods';
const newFoodUrl = `${catalogUrl}/new`;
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

  it('vuelve a Comidas desde el encabezado', async () => {
    const harness = await openCatalog(catalogUrl);

    await click(harness, 'Volver');
    expect(currentUrl()).toBe('/nutrition');
    expect(view(harness).querySelector('h1')?.textContent).toBe('Comidas');
  });
});

describe('FoodsPage: código de barras del envase', () => {
  const GTIN = '7790895000782';
  const product = {
    status: 1,
    product: {
      product_name: 'Galletitas de agua',
      brands: 'Vento',
      serving_quantity: 30,
      serving_size: '2 galletitas (30 g)',
      nutriments: {
        'energy-kcal_100g': 420,
        proteins_100g: 9.5,
        carbohydrates_100g: 72,
        fat_100g: 12,
      },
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
        provideRouter(routes.filter(({ path }) => path === 'nutrition')),
      ],
    });
    await TestBed.inject(ForgeDatabaseService).open();
  });

  afterEach(async () => {
    const db = TestBed.inject(ForgeDatabaseService);
    db.close();
    await db.delete();
  });

  /** La búsqueda resuelve fuera del ciclo: se espera el efecto visible, no un tiempo fijo. */
  async function until(harness: RouterTestingHarness, done: () => boolean): Promise<void> {
    const deadline = Date.now() + 2000;
    while (!done()) {
      if (Date.now() > deadline) throw new Error(`No se llegó a tiempo (${currentUrl()})`);
      harness.detectChanges();
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }
    harness.detectChanges();
  }

  function foods(): DexieFoodRepository {
    return TestBed.inject(DexieFoodRepository);
  }

  async function searchCode(harness: RouterTestingHarness, code: string): Promise<void> {
    typeIn(harness, 'Código de barras', code);
    await searchBarcode(harness);
  }

  /** La pantalla del formulario carga el alimento guardado antes de mostrarlo. */
  async function formReady(harness: RouterTestingHarness): Promise<void> {
    await until(harness, () => view(harness).querySelector('form') !== null);
  }

  it('si el código ya está en el catálogo abre ese alimento tal cual y no pregunta al proveedor', async () => {
    await seedCatalog({ ...rice, gtin: GTIN, servingGrams: 30, servingLabel: '2 galletitas' });
    const harness = await openCatalog(catalogUrl);

    await searchCode(harness, GTIN);
    await until(harness, () => currentUrl() === `${catalogUrl}/arroz/edit`);
    await formReady(harness);

    expect(field(harness, 'Nombre').value).toBe('Arroz');
    expect(field(harness, 'Calorías (kcal)').value).toBe('130');
    expect(field(harness, 'Porción del envase (g)').value).toBe('30');
    expect(sent).toEqual([]);
  });

  it('lo que llega del proveedor se ve como borrador editable y no se guarda ni al cancelar', async () => {
    const harness = await openCatalog(catalogUrl);

    await searchCode(harness, GTIN);
    await until(harness, () => currentUrl() === newFoodUrl);

    expect(field(harness, 'Nombre').value).toBe('Galletitas de agua (Vento)');
    expect(field(harness, 'Calorías (kcal)').value).toBe('420');
    expect(field(harness, 'Proteína (g)').value).toBe('9,5');
    expect(field(harness, 'Carbohidratos (g)').value).toBe('72');
    expect(field(harness, 'Grasas (g)').value).toBe('12');
    expect(field(harness, 'Porción del envase (g)').value).toBe('30');
    expect(field(harness, 'Medida casera').value).toBe('2 galletitas (30 g)');
    expect(view(harness).textContent).toContain(`Código de barras: ${GTIN}`);
    expect(await foods().list()).toEqual([]);

    await click(harness, 'Volver');
    await renderCatalog(harness);
    expect(currentUrl()).toBe(catalogUrl);
    expect(rows(harness)).toEqual([]);
    expect(view(harness).textContent).toContain('Todavía no cargaste alimentos.');
  });

  it('al confirmar guarda el alimento con el código y la búsqueda siguiente ya es local', async () => {
    const harness = await openCatalog(catalogUrl);

    await searchCode(harness, GTIN);
    await until(harness, () => currentUrl() === newFoodUrl);
    await click(harness, 'Guardar');

    expect(currentUrl()).toBe(catalogUrl);
    expect(rows(harness)).toEqual(['Galletitas de agua (Vento) 420 kcal · P 9,5 g · C 72 g · G 12 g cada 100 g']);
    const [saved] = await foods().list();
    expect(saved).toMatchObject({ gtin: GTIN, servingGrams: 30, servingLabel: '2 galletitas (30 g)' });
    expect(sent).toHaveLength(1);

    await searchCode(harness, GTIN);
    await until(harness, () => currentUrl().endsWith('/edit'));
    await formReady(harness);

    expect(field(harness, 'Nombre').value).toBe('Galletitas de agua (Vento)');
    expect(sent).toHaveLength(1);
  });

  it('si se corrige el código mientras busca, la respuesta vieja no abre nada', async () => {
    const OTHER_GTIN = '4006381333931';
    let resolveFirst: ((response: ProductLookupResponse) => void) | undefined;
    answer = () => new Promise<ProductLookupResponse>((resolve) => {
      resolveFirst = resolve;
    });
    const harness = await openCatalog(catalogUrl);

    await searchCode(harness, GTIN);
    await until(harness, () => view(harness).textContent?.includes('Buscando el código...') === true);

    // Se corrige el código sin volver a buscar: la consulta vieja ya no es de lo que se ve.
    typeIn(harness, 'Código de barras', OTHER_GTIN);
    answer = answerOf({
      status: 1,
      product: { product_name: 'Otro producto', brands: 'Marca', nutriments: { 'energy-kcal_100g': 100 } },
    });
    resolveFirst?.({ ok: true, status: 200, json: () => Promise.resolve(product) });
    await new Promise<void>((resolve) => setTimeout(resolve, 20));
    harness.detectChanges();

    expect(currentUrl()).toBe(catalogUrl);
    expect(view(harness).textContent).not.toContain('Encontramos el producto en Open Food Facts');
    expect(view(harness).textContent).not.toContain('Buscando el código...');
    expect(await foods().list()).toEqual([]);

    await searchBarcode(harness);
    await until(harness, () => currentUrl() === newFoodUrl);

    expect(field(harness, 'Nombre').value).toBe('Otro producto (Marca)');
  });

  it('si no hay red lo dice distinto y deja cargar a mano con el código que se escribió', async () => {
    answer = () => Promise.reject(new Error('sin red'));
    const harness = await openCatalog(catalogUrl);

    await searchCode(harness, GTIN);
    await until(harness, () =>
      view(harness).textContent?.includes('No pudimos buscar el código: no hay conexión. Cargá el alimento a mano.') === true);
    expect(await foods().list()).toEqual([]);

    await click(harness, 'Cargar el alimento a mano');
    await until(harness, () => currentUrl() === newFoodUrl);

    expect(field(harness, 'Nombre').value).toBe('');
    expect(field(harness, 'Calorías (kcal)').value).toBe('');
    expect(field(harness, 'Medida casera').value).toBe('');
    expect(view(harness).textContent).toContain(`Código de barras: ${GTIN}`);
    expect(await foods().list()).toEqual([]);

    typeIn(harness, 'Nombre', 'Galletitas');
    typeIn(harness, 'Calorías (kcal)', '430');
    typeIn(harness, 'Proteína (g)', '9');
    typeIn(harness, 'Carbohidratos (g)', '70');
    typeIn(harness, 'Grasas (g)', '13');
    await click(harness, 'Guardar');

    expect(currentUrl()).toBe(catalogUrl);
    expect(await foods().list()).toMatchObject([{ name: 'Galletitas', gtin: GTIN }]);
    expect(sent).toHaveLength(1);
  });

  it.each([
    [
      'no lo conoce',
      GTIN,
      answerOf({ status: 0 }),
      'Ese código no está en Open Food Facts. Cargá el alimento a mano.',
      1,
    ],
    [
      'no responde bien',
      GTIN,
      answerOf({ nada: true }, 500),
      'No pudimos buscar el código: el proveedor no respondió bien. Cargá el alimento a mano.',
      1,
    ],
    ['un código inválido', '12345', answerOf(product), 'Ese código no es válido: tiene que tener 8, 12 o 13 dígitos.', 0],
  ])('cuando el proveedor %s lo dice con su propio mensaje y no escribe nada', async (_case, code, fetcher, message, requests) => {
    answer = fetcher;
    const harness = await openCatalog(catalogUrl);

    await searchCode(harness, code);
    await until(harness, () => view(harness).textContent?.includes(message) === true);

    expect(currentUrl()).toBe(catalogUrl);
    expect(await foods().list()).toEqual([]);
    expect(sent).toHaveLength(requests);
  });

  it('si el borrador trae valores que no cierran, la validación de siempre avisa y no se guarda nada', async () => {
    answer = answerOf({
      status: 1,
      product: {
        product_name: 'Mezcla rara',
        nutriments: { 'energy-kcal_100g': 300, proteins_100g: 60, carbohydrates_100g: 60, fat_100g: 10 },
      },
    });
    const harness = await openCatalog(catalogUrl);

    await searchCode(harness, GTIN);
    await until(harness, () => currentUrl() === newFoodUrl);
    await click(harness, 'Guardar');

    expect(currentUrl()).toBe(newFoodUrl);
    expect(view(harness).querySelector('[role="alert"]')?.textContent?.trim()).toBe(
      'Alimento no válido: proteína, carbohidratos y grasas no pueden sumar más de 100 g cada 100 g',
    );
    expect(await foods().list()).toEqual([]);
  });
});
