/**
 * La consulta pública de lectura a Open Food Facts: documentos fijos del piloto en vez de red, y el
 * pedido exacto que sale del teléfono (solo el código, sin cuenta, sin datos del usuario).
 */
import { TestBed } from '@angular/core/testing';
import { PRODUCT_SOURCE_KIND, ProductLookupSource, type ProductDraft } from '../domain/product-lookup';
import {
  OpenFoodFactsProductLookup,
  PRODUCT_LOOKUP_FETCH,
  type ProductLookupRequestInit,
  type ProductLookupResponse,
} from './open-food-facts.product-lookup';

const GTIN = '7790895000782';
const URL_FOR_GTIN = `https://world.openfoodfacts.org/api/v2/product/${GTIN}.json?fields=product_name,brands,serving_quantity,serving_size,nutriments`;

const reply = (body: unknown, status = 200): ProductLookupResponse => ({
  ok: status >= 200 && status < 300,
  status,
  json: () => Promise.resolve(body),
});

const brokenJson = (status = 200): ProductLookupResponse => ({
  ok: status >= 200 && status < 300,
  status,
  json: () => Promise.reject(new SyntaxError('Unexpected token < in JSON')),
});

/** Un cuerpo que no termina hasta que el plazo corta el pedido: se prueba el corte a mitad de lectura. */
const stalledBody = (signal: AbortSignal): Promise<unknown> =>
  new Promise<unknown>((_resolve, reject) => {
    const fail = () => reject(new DOMException('The operation was aborted.', 'AbortError'));
    if (signal.aborted) fail();
    else signal.addEventListener('abort', fail);
  });

/**
 * Cinco fragmentos fijos que cubren lo que se vio en el piloto (D3): envase completo, medida casera,
 * bebida en mililitros, envase con datos faltantes y valores del proveedor tomados tal cual.
 */
const PILOT_PATTERNS: readonly { readonly label: string; readonly payload: unknown; readonly expected: ProductDraft }[] = [
  {
    label: 'envase completo',
    payload: {
      status: 1,
      product: {
        product_name: 'Galletitas de agua',
        brands: 'Marca',
        serving_size: '30 g',
        serving_quantity: '30',
        nutriments: { 'energy-kcal_100g': 420, proteins_100g: 9.5, carbohydrates_100g: 72, fat_100g: 12 },
      },
    },
    expected: { name: 'Galletitas de agua', brands: 'Marca', kcalPer100g: 420, proteinPer100g: 9.5, carbsPer100g: 72, fatPer100g: 12, servingGrams: 30 },
  },
  {
    label: 'medida casera sin gramos',
    payload: {
      status: 1,
      product: {
        product_name: 'Galletitas surtidas',
        serving_size: '2 galletitas',
        serving_quantity: 30,
        nutriments: { 'energy-kcal_100g': 460, proteins_100g: 6.5, carbohydrates_100g: 68, fat_100g: 18 },
      },
    },
    // "2 galletitas" no dice gramos y el monto suelto de la porción tampoco es una unidad de peso:
    // los gramos faltan, y sin gramos la medida casera no se puede guardar como alimento (T1).
    expected: { name: 'Galletitas surtidas', kcalPer100g: 460, proteinPer100g: 6.5, carbsPer100g: 68, fatPer100g: 18 },
  },
  {
    label: 'bebida en mililitros',
    payload: {
      status: 1,
      product: {
        product_name: 'Jugo de naranja',
        serving_size: '250 ml',
        serving_quantity: '250',
        nutriments: { 'energy-kcal_100g': 45, proteins_100g: 0.7, carbohydrates_100g: 10, fat_100g: 0.2 },
      },
    },
    expected: { name: 'Jugo de naranja', kcalPer100g: 45, proteinPer100g: 0.7, carbsPer100g: 10, fatPer100g: 0.2 },
  },
  {
    label: 'envase con datos faltantes',
    payload: { status: 1, product: { product_name: 'Pan casero', nutriments: { 'energy-kcal_100g': 250 } } },
    expected: { name: 'Pan casero', kcalPer100g: 250 },
  },
  {
    label: 'valores del proveedor tal cual',
    payload: {
      status: 1,
      product: {
        product_name: 'Vento',
        brands: 'Bagley',
        serving_size: '1 paquete (30 g)',
        serving_quantity: '30',
        nutriments: { 'energy-kcal_100g': 460, proteins_100g: 20.5, carbohydrates_100g: 60, fat_100g: 6.5 },
      },
    },
    expected: {
      name: 'Vento',
      brands: 'Bagley',
      kcalPer100g: 460,
      proteinPer100g: 20.5,
      carbsPer100g: 60,
      fatPer100g: 6.5,
      servingGrams: 30,
      servingLabel: '1 paquete (30 g)',
    },
  },
];

describe('OpenFoodFactsProductLookup', () => {
  const send = jest.fn(
    (_url: string, _init: ProductLookupRequestInit): Promise<ProductLookupResponse> =>
      Promise.reject(new Error('el test no armó la respuesta')),
  );

  beforeEach(() => {
    send.mockReset();
    TestBed.configureTestingModule({
      providers: [
        { provide: ProductLookupSource, useClass: OpenFoodFactsProductLookup },
        { provide: PRODUCT_LOOKUP_FETCH, useValue: send },
      ],
    });
  });

  const lookup = (gtin = GTIN) => TestBed.inject(ProductLookupSource).findByGtin(gtin);

  it('asks exactly for that code, at the fixed host, without cookies, auth, cache, redirects or referrer', async () => {
    send.mockResolvedValue(reply({ status: 0 }));

    await lookup();

    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]?.[0]).toBe(URL_FOR_GTIN);
    const init = send.mock.calls[0]?.[1];
    expect(init?.credentials).toBe('omit');
    expect(init?.cache).toBe('no-store');
    expect(init?.redirect).toBe('error');
    expect(init?.referrerPolicy).toBe('no-referrer');
    expect(init?.headers).toEqual({ Accept: 'application/json' });
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it('reports a miss when the provider does not know the code', async () => {
    send.mockResolvedValue(reply({ status: 0, status_verbose: 'product not found' }));
    expect(await lookup()).toEqual({ kind: PRODUCT_SOURCE_KIND.NOT_FOUND });
  });

  it.each([2, -1, 0.5])('reports the unknown payload status %p as a provider failure, not as a miss', async (status) => {
    send.mockResolvedValue(reply({ status, product: { product_name: 'Galletitas' } }));
    expect(await lookup()).toEqual({ kind: PRODUCT_SOURCE_KIND.PROVIDER });
  });

  for (const pattern of PILOT_PATTERNS) {
    it(`preloads the pilot pattern: ${pattern.label}`, async () => {
      send.mockResolvedValue(reply(pattern.payload));
      expect(await lookup()).toEqual({ kind: PRODUCT_SOURCE_KIND.FOUND, draft: pattern.expected });
    });
  }

  it('keeps a real zero and leaves a missing value absent instead of inventing a zero', async () => {
    send.mockResolvedValue(
      reply({ status: 1, product: { product_name: 'Agua mineral', nutriments: { 'energy-kcal_100g': 0, proteins_100g: 0, fat_100g: null } } }),
    );

    const result = await lookup();

    expect(result).toEqual({ kind: PRODUCT_SOURCE_KIND.FOUND, draft: { name: 'Agua mineral', kcalPer100g: 0, proteinPer100g: 0 } });
  });

  it('leaves out a value that cannot be a food value', async () => {
    send.mockResolvedValue(
      reply({
        status: 1,
        product: {
          product_name: 'Aceite',
          serving_size: '900 g',
          serving_quantity: '900',
          nutriments: { 'energy-kcal_100g': 1200, proteins_100g: -1, carbohydrates_100g: 'no dice', fat_100g: 100 },
        },
      }),
    );

    expect(await lookup()).toEqual({ kind: PRODUCT_SOURCE_KIND.FOUND, draft: { name: 'Aceite', fatPer100g: 100, servingGrams: 900 } });
  });

  it('does not take a serving in millilitres or an arbitrary unit as grams', async () => {
    send.mockResolvedValue(reply({ status: 1, product: { product_name: 'Gaseosa', serving_size: '1 botella (500 ml)', serving_quantity: 500 } }));
    expect(await lookup()).toEqual({ kind: PRODUCT_SOURCE_KIND.FOUND, draft: { name: 'Gaseosa' } });
  });

  it('treats a household measure with an explicit gram expression as editable text plus grams', async () => {
    send.mockResolvedValue(reply({ status: 1, product: { product_name: 'Yogur', serving_size: '1 pote (190 g)' } }));
    expect(await lookup()).toEqual({ kind: PRODUCT_SOURCE_KIND.FOUND, draft: { name: 'Yogur', servingGrams: 190, servingLabel: '1 pote (190 g)' } });
  });

  it.each([
    ['un monto suelto sin texto del envase', undefined, 30],
    ['un monto suelto con un texto que no dice gramos', '1 scoop', 30],
    ['un monto suelto con una medida casera', '2 galletitas', '30'],
  ])('does not read a bare serving amount as grams: %s', async (_label, servingSize, servingQuantity) => {
    send.mockResolvedValue(
      reply({ status: 1, product: { product_name: 'Suplemento', serving_size: servingSize, serving_quantity: servingQuantity } }),
    );

    // Sin unidad de gramos no hay peso: el monto no se inventa y la medida casera sin gramos no sirve.
    expect(await lookup()).toEqual({ kind: PRODUCT_SOURCE_KIND.FOUND, draft: { name: 'Suplemento' } });
  });

  it('keeps grams when the serving amount itself says the gram unit', async () => {
    send.mockResolvedValue(reply({ status: 1, product: { product_name: 'Proteína', serving_size: '1 scoop', serving_quantity: '30 g' } }));
    expect(await lookup()).toEqual({ kind: PRODUCT_SOURCE_KIND.FOUND, draft: { name: 'Proteína', servingGrams: 30, servingLabel: '1 scoop' } });
  });

  it('does not read a negative weight as grams', async () => {
    send.mockResolvedValue(reply({ status: 1, product: { product_name: 'Queso', serving_size: '-30 g' } }));
    expect(await lookup()).toEqual({ kind: PRODUCT_SOURCE_KIND.FOUND, draft: { name: 'Queso' } });
  });

  it('reports an HTTP 404 answer as a miss, which is what the provider means by it', async () => {
    send.mockResolvedValue(reply({}, 404));
    expect(await lookup()).toEqual({ kind: PRODUCT_SOURCE_KIND.NOT_FOUND });
  });

  it.each([401, 403, 429, 500])('reports an HTTP %p answer as a provider failure, not as a miss', async (status) => {
    send.mockResolvedValue(reply({}, status));
    expect(await lookup()).toEqual({ kind: PRODUCT_SOURCE_KIND.PROVIDER });
  });

  it('reports an answer that is not JSON as a provider failure', async () => {
    send.mockResolvedValue(brokenJson());
    expect(await lookup()).toEqual({ kind: PRODUCT_SOURCE_KIND.PROVIDER });
  });

  it.each([
    ['no object', 'texto plano'],
    ['no status', { product: { product_name: 'Galletitas' } }],
    ['no product', { status: 1 }],
    ['nothing to prefill', { status: 1, product: { brands: '   ', nutriments: { 'energy-kcal_100g': 400 } } }],
  ])('reports a malformed answer (%s) as a provider failure', async (_label, payload) => {
    send.mockResolvedValue(reply(payload));
    expect(await lookup()).toEqual({ kind: PRODUCT_SOURCE_KIND.PROVIDER });
  });

  it('reports a network failure when the request cannot be made', async () => {
    send.mockRejectedValue(new TypeError('Failed to fetch'));
    expect(await lookup()).toEqual({ kind: PRODUCT_SOURCE_KIND.NETWORK });
  });

  it('gives up after a bounded wait and reports a network failure', async () => {
    jest.useFakeTimers();
    send.mockImplementation(
      (_url, init) =>
        new Promise<ProductLookupResponse>((_resolve, reject) => {
          init.signal.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );

    const pending = lookup();
    jest.advanceTimersByTime(8000);

    await expect(pending).resolves.toEqual({ kind: PRODUCT_SOURCE_KIND.NETWORK });
    jest.useRealTimers();
  });

  it('keeps the deadline while the body is being read and reports a network failure when it stalls', async () => {
    jest.useFakeTimers();
    // El cuerpo llega tarde: la búsqueda ya recibió los encabezados pero el documento no termina.
    send.mockImplementation((_url, init) =>
      Promise.resolve({
        ok: true,
        status: 200,
        json: () => stalledBody(init.signal),
      }),
    );

    const pending = lookup();
    // Encabezados recibidos y cuerpo empezando a leerse: recién ahí corre el plazo.
    await Promise.resolve();
    await Promise.resolve();
    jest.advanceTimersByTime(8000);
    jest.useRealTimers();

    await expect(pending).resolves.toEqual({ kind: PRODUCT_SOURCE_KIND.NETWORK });
  });

  it('reports a broken body as a provider failure instead of making up an abort', async () => {
    send.mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.reject(new SyntaxError('Unexpected end of JSON input')),
    });

    expect(await lookup()).toEqual({ kind: PRODUCT_SOURCE_KIND.PROVIDER });
  });
});
