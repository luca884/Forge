/**
 * La entrada numérica del código del envase: busca con el caso de uso de T2 y no escribe nada.
 * Lo que encuentra lo emite; los cuatro finales sin producto son mensajes distintos y todos dejan
 * seguir por la carga manual, que se queda con el GTIN válido que ya se escribió.
 */
import { TestBed } from '@angular/core/testing';
import type { Food } from '../../domain/food.entity';
import { PRODUCT_LOOKUP_KIND, type ProductDraft, type ProductLookupResult } from '../../domain/product-lookup';
import { LookupFoodByBarcodeUseCase } from '../../domain/use-cases/lookup-food-by-barcode.use-case';
import { NUTRIENT_BASIS } from '../format/food-portion';
import { createNewFoodForm } from './new-food-fields.component';
import {
  applyProductDraft,
  BARCODE_PREFILL_KEY,
  BarcodeLookupComponent,
  foodNameFromDraft,
  readBarcodePrefill,
  type BarcodePrefill,
} from './barcode-lookup.component';

const GTIN = '7790895000782';
const OTHER_GTIN = '4006381333931';

const storedFood: Food = {
  id: 'galletitas',
  name: 'Galletitas de agua',
  nameKey: 'galletitas de agua',
  kcalPer100g: 420,
  proteinPer100g: 9.5,
  carbsPer100g: 72,
  fatPer100g: 12,
  gtin: GTIN,
  servingGrams: 30,
  servingLabel: '2 galletitas',
  updatedAt: 5,
};

const draft: ProductDraft = {
  name: 'Galletitas de agua',
  brands: 'Vento',
  kcalPer100g: 420,
  proteinPer100g: 9.5,
  carbsPer100g: 72,
  fatPer100g: 12,
  servingGrams: 30,
  servingLabel: '2 galletitas',
};

const MESSAGE = {
  LOCAL: 'Ya lo tenés en tu catálogo.',
  REMOTE: 'Encontramos el producto en Open Food Facts. Revisá los datos y guardalo con Guardar.',
  NOT_FOUND: 'Ese código no está en Open Food Facts. Cargá el alimento a mano.',
  NETWORK: 'No pudimos buscar el código: no hay conexión. Cargá el alimento a mano.',
  PROVIDER: 'No pudimos buscar el código: el proveedor no respondió bien. Cargá el alimento a mano.',
  INVALID: 'Ese código no es válido: tiene que tener 8, 12 o 13 dígitos.',
};

const lookup = { execute: jest.fn<Promise<ProductLookupResult>, [string]>() };

function byLabel(root: HTMLElement, label: string): HTMLInputElement {
  const input = Array.from(root.querySelectorAll('label'))
    .find((el) => el.textContent?.trim() === label);
  const control = input?.control;
  if (!(control instanceof HTMLInputElement)) throw new Error(`No hay un campo con etiqueta "${label}"`);
  return control;
}

function button(root: HTMLElement, text: string): HTMLButtonElement | undefined {
  return Array.from(root.querySelectorAll('button')).find((el) => (el.getAttribute('aria-label') ?? el.textContent?.trim()) === text);
}

function press(root: HTMLElement, text: string): void {
  const control = button(root, text);
  if (!control) throw new Error(`No hay un botón con texto "${text}"`);
  control.click();
}

/** Las promesas del caso de uso resuelven fuera del ciclo: se deja correr lo pendiente y se repinta. */
async function settle(fixture: ReturnType<typeof render>['fixture']): Promise<void> {
  for (let turn = 0; turn < 6; turn += 1) {
    fixture.detectChanges();
    await new Promise<void>((resolve) => setTimeout(resolve));
  }
  fixture.detectChanges();
}

function render() {
  const fixture = TestBed.createComponent(BarcodeLookupComponent);
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const emitted = { existing: [] as Food[], prefill: [] as BarcodePrefill[] };
  fixture.componentInstance.existing.subscribe((food) => emitted.existing.push(food));
  fixture.componentInstance.prefill.subscribe((value) => emitted.prefill.push(value));
  return { fixture, root, emitted };
}

async function search(rendered: ReturnType<typeof render>, code: string): Promise<void> {
  byLabel(rendered.root, 'Código de barras').value = code;
  byLabel(rendered.root, 'Código de barras').dispatchEvent(new Event('input'));
  rendered.fixture.detectChanges();
  byLabel(rendered.root, 'Código de barras').dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
  );
  await settle(rendered.fixture);
}

describe('BarcodeLookupComponent', () => {
  beforeEach(() => {
    lookup.execute.mockReset();
    TestBed.configureTestingModule({
      providers: [{ provide: LookupFoodByBarcodeUseCase, useValue: lookup }],
    });
  });

  it('tiene la entrada numérica del código y solo busca cuando se lo pide', async () => {
    const rendered = render();
    const field = byLabel(rendered.root, 'Código de barras');
    expect(field.inputMode).toBe('numeric');
    expect(field.getAttribute('enterkeyhint')).toBe('search');
    expect(rendered.root.querySelector('#' + field.getAttribute('aria-describedby'))?.textContent)
      .toContain('tocá «Buscar» en el teclado');
    expect(button(rendered.root, 'Buscar')).toBeUndefined();
    expect(lookup.execute).not.toHaveBeenCalled();

    lookup.execute.mockResolvedValue({ kind: PRODUCT_LOOKUP_KIND.INVALID_CODE });
    await search(rendered, '  12-34 56 ');

    expect(lookup.execute).toHaveBeenCalledWith('  12-34 56 ');
  });

  it('también busca con Enter, sin apretar el botón', async () => {
    lookup.execute.mockResolvedValue({ kind: PRODUCT_LOOKUP_KIND.INVALID_CODE });
    const rendered = render();
    const input = byLabel(rendered.root, 'Código de barras');
    input.value = GTIN;
    input.dispatchEvent(new Event('input'));
    rendered.fixture.detectChanges();

    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await settle(rendered.fixture);

    expect(lookup.execute).toHaveBeenCalledWith(GTIN);
    expect(rendered.root.textContent).toContain(MESSAGE.INVALID);
  });

  it('cancela el Enter para que el formulario que lo contiene no se envíe', async () => {
    lookup.execute.mockResolvedValue({ kind: PRODUCT_LOOKUP_KIND.INVALID_CODE });
    const rendered = render();
    const input = byLabel(rendered.root, 'Código de barras');
    input.value = GTIN;
    input.dispatchEvent(new Event('input'));
    rendered.fixture.detectChanges();

    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    input.dispatchEvent(enter);
    await settle(rendered.fixture);

    expect(enter.defaultPrevented).toBe(true);
    expect(lookup.execute).toHaveBeenCalledWith(GTIN);
  });

  it('avisa que lo propuesto dejó de valer al corregir el código y al lanzar otra búsqueda', async () => {
    const rendered = render();
    const discarded: string[] = [];
    rendered.fixture.componentInstance.discarded.subscribe(() => discarded.push('discarded'));
    const input = byLabel(rendered.root, 'Código de barras');

    input.value = GTIN;
    input.dispatchEvent(new Event('input'));
    rendered.fixture.detectChanges();
    expect(discarded).toHaveLength(1);

    lookup.execute.mockResolvedValue({ kind: PRODUCT_LOOKUP_KIND.INVALID_CODE });
    byLabel(rendered.root, 'Código de barras').dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
  );
    await settle(rendered.fixture);
    expect(discarded).toHaveLength(2);
  });

  it('editar el código mientras se busca descarta la respuesta que estaba en camino', async () => {
    let resolveFirst: ((result: ProductLookupResult) => void) | undefined;
    lookup.execute.mockImplementationOnce(() => new Promise<ProductLookupResult>((resolve) => {
      resolveFirst = resolve;
    }));
    const rendered = render();
    const input = byLabel(rendered.root, 'Código de barras');
    input.value = GTIN;
    input.dispatchEvent(new Event('input'));
    rendered.fixture.detectChanges();
    byLabel(rendered.root, 'Código de barras').dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
  );
    await settle(rendered.fixture);
    expect(rendered.root.textContent).toContain('Buscando el código...');

    // Se corrige el código sin volver a buscar: la consulta vieja ya no es de lo que se ve.
    input.value = OTHER_GTIN;
    input.dispatchEvent(new Event('input'));
    rendered.fixture.detectChanges();

    resolveFirst?.({ kind: PRODUCT_LOOKUP_KIND.NOT_FOUND });
    await settle(rendered.fixture);

    expect(rendered.emitted.prefill).toEqual([]);
    expect(rendered.root.textContent).not.toContain(MESSAGE.NOT_FOUND);
    expect(rendered.root.textContent).not.toContain('Buscando el código...');
    expect(button(rendered.root, 'Cargar el alimento a mano')).toBeUndefined();

    lookup.execute.mockResolvedValueOnce({ kind: PRODUCT_LOOKUP_KIND.REMOTE, gtin: OTHER_GTIN, draft });
    byLabel(rendered.root, 'Código de barras').dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
  );
    await settle(rendered.fixture);

    expect(rendered.emitted.prefill).toEqual([{ gtin: OTHER_GTIN, draft }]);
    expect(rendered.root.textContent).toContain(MESSAGE.REMOTE);
  });

  it('si el código ya está en el catálogo emite el alimento guardado y no ofrece la carga manual', async () => {
    lookup.execute.mockResolvedValue({ kind: PRODUCT_LOOKUP_KIND.LOCAL, gtin: GTIN, food: storedFood });
    const rendered = render();

    await search(rendered, GTIN);

    expect(rendered.emitted.existing).toEqual([storedFood]);
    expect(rendered.emitted.prefill).toEqual([]);
    expect(rendered.root.textContent).toContain(MESSAGE.LOCAL);
    expect(button(rendered.root, 'Cargar el alimento a mano')).toBeUndefined();
  });

  it('lo que llega del proveedor se emite como borrador con el código normalizado y no se guarda', async () => {
    lookup.execute.mockResolvedValue({ kind: PRODUCT_LOOKUP_KIND.REMOTE, gtin: GTIN, draft });
    const rendered = render();

    await search(rendered, '7790-8950 00782');

    expect(rendered.emitted.prefill).toEqual([{ gtin: GTIN, draft }]);
    expect(rendered.emitted.existing).toEqual([]);
    expect(rendered.root.textContent).toContain(MESSAGE.REMOTE);
    expect(button(rendered.root, 'Guardar')).toBeUndefined();
  });

  it.each([
    [PRODUCT_LOOKUP_KIND.NOT_FOUND, MESSAGE.NOT_FOUND],
    [PRODUCT_LOOKUP_KIND.NETWORK, MESSAGE.NETWORK],
    [PRODUCT_LOOKUP_KIND.PROVIDER, MESSAGE.PROVIDER],
  ])('distingue el final %s y deja seguir a mano con el GTIN escrito', async (kind, message) => {
    lookup.execute.mockResolvedValue({ kind });
    const rendered = render();

    await search(rendered, ` ${GTIN} `);

    expect(rendered.root.textContent).toContain(message);
    expect(rendered.emitted.prefill).toEqual([]);

    press(rendered.root, 'Cargar el alimento a mano');
    expect(rendered.emitted.prefill).toEqual([{ gtin: GTIN }]);
  });

  it('un código inválido tiene su propio mensaje y la carga manual no se queda con un GTIN inventado', async () => {
    lookup.execute.mockResolvedValue({ kind: PRODUCT_LOOKUP_KIND.INVALID_CODE });
    const rendered = render();

    await search(rendered, '12345');

    expect(rendered.root.textContent).toContain(MESSAGE.INVALID);
    expect(rendered.root.querySelector('[role="alert"]')?.textContent).toContain(MESSAGE.INVALID);

    press(rendered.root, 'Cargar el alimento a mano');
    expect(rendered.emitted.prefill).toEqual([{}]);
  });

  it('una respuesta vieja no pisa la búsqueda que se hizo después', async () => {
    let resolveFirst: ((result: ProductLookupResult) => void) | undefined;
    lookup.execute.mockImplementationOnce(() => new Promise<ProductLookupResult>((resolve) => {
      resolveFirst = resolve;
    }));
    lookup.execute.mockResolvedValueOnce({ kind: PRODUCT_LOOKUP_KIND.REMOTE, gtin: OTHER_GTIN, draft });
    const rendered = render();

    byLabel(rendered.root, 'Código de barras').value = GTIN;
    byLabel(rendered.root, 'Código de barras').dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
  );
    await settle(rendered.fixture);
    expect(rendered.root.textContent).toContain('Buscando el código...');

    await search(rendered, OTHER_GTIN);
    expect(rendered.emitted.prefill).toEqual([{ gtin: OTHER_GTIN, draft }]);

    resolveFirst?.({ kind: PRODUCT_LOOKUP_KIND.PROVIDER });
    await settle(rendered.fixture);

    expect(rendered.root.textContent).toContain(MESSAGE.REMOTE);
    expect(rendered.root.textContent).not.toContain(MESSAGE.PROVIDER);
    expect(rendered.emitted.prefill).toEqual([{ gtin: OTHER_GTIN, draft }]);
  });
});

describe('foodNameFromDraft', () => {
  it('arma el nombre con el producto y, entre paréntesis, la marca', () => {
    expect(foodNameFromDraft({ name: 'Galletitas de agua', brands: 'Vento' })).toBe('Galletitas de agua (Vento)');
    expect(foodNameFromDraft({ name: '  Galletitas  ', brands: ' Vento ' })).toBe('Galletitas (Vento)');
  });

  it('usa la marca sola cuando el envase no dice el producto', () => {
    expect(foodNameFromDraft({ brands: 'Vento' })).toBe('Vento');
  });

  it('no inventa un nombre cuando el envase no dice ninguno', () => {
    expect(foodNameFromDraft({})).toBeUndefined();
    expect(foodNameFromDraft(undefined)).toBeUndefined();
    expect(foodNameFromDraft({ name: '  ', brands: ' ' })).toBeUndefined();
  });

  it('si el nombre con la marca no entra en el alimento, se queda con el nombre del producto', () => {
    const name = 'G'.repeat(70);
    const brands = 'B'.repeat(20);

    expect(foodNameFromDraft({ name, brands })).toBe(name);
  });
});

describe('applyProductDraft', () => {
  it('precarga lo que el envase dice y deja vacío lo que no dice, sin inventar cantidades', () => {
    const form = createNewFoodForm();

    applyProductDraft(form, { name: 'Agua mineral', kcalPer100g: 0, servingGrams: 500 });

    expect(form.getRawValue()).toEqual({
      name: 'Agua mineral',
      nutrientBasis: NUTRIENT_BASIS.PER_100G,
      kcalPer100g: '0',
      proteinPer100g: '',
      carbsPer100g: '',
      fatPer100g: '',
      servingGrams: '500',
      servingLabel: '',
    });
  });

  it('no borra lo que la persona ya escribió: solo pisa los campos que el envase trae', () => {
    const form = createNewFoodForm();
    form.patchValue({ name: 'Arroz', proteinPer100g: '2,7', servingLabel: '1 taza' });

    applyProductDraft(form, { brands: 'Vento' });

    expect(form.getRawValue()).toMatchObject({
      name: 'Vento', proteinPer100g: '2,7', servingLabel: '1 taza', servingGrams: '',
    });
  });

  it('los valores del borrador son cada 100 g: vuelve a esa base aunque el formulario estuviera por porción', () => {
    const form = createNewFoodForm();
    form.patchValue({ nutrientBasis: NUTRIENT_BASIS.PER_SERVING, servingGrams: '190' });

    applyProductDraft(form, { name: 'Yogur', kcalPer100g: 52.6 });

    expect(form.getRawValue()).toMatchObject({
      nutrientBasis: NUTRIENT_BASIS.PER_100G, kcalPer100g: '52,6', servingGrams: '190',
    });
  });

  it('sin borrador no toca el formulario', () => {
    const form = createNewFoodForm();
    form.patchValue({ name: 'Arroz' });

    applyProductDraft(form, undefined);

    expect(form.getRawValue().name).toBe('Arroz');
  });
});

describe('readBarcodePrefill', () => {
  it('lee la precarga que dejó la búsqueda en el catálogo', () => {
    const prefill: BarcodePrefill = { gtin: GTIN, draft: { name: 'Galletitas de agua' } };

    expect(readBarcodePrefill({ [BARCODE_PREFILL_KEY]: prefill })).toEqual(prefill);
    expect(readBarcodePrefill({ [BARCODE_PREFILL_KEY]: { gtin: GTIN } })).toEqual({ gtin: GTIN });
  });

  it('no inventa una precarga cuando el estado de navegación no la tiene', () => {
    expect(readBarcodePrefill(undefined)).toBeUndefined();
    expect(readBarcodePrefill(null)).toBeUndefined();
    expect(readBarcodePrefill('7790895000782')).toBeUndefined();
    expect(readBarcodePrefill({ otro: { gtin: GTIN } })).toBeUndefined();
    expect(readBarcodePrefill({ [BARCODE_PREFILL_KEY]: {} })).toBeUndefined();
    expect(readBarcodePrefill({ [BARCODE_PREFILL_KEY]: { gtin: 42 } })).toBeUndefined();
  });
});
