/**
 * La cámara de Android del componente compartido: el botón existe solo cuando el escáner está
 * disponible, lo escaneado entra por el mismo campo numérico y sigue el mismo flujo de búsqueda, y
 * un código que no es GTIN va a la carga manual sin consultar al proveedor. Cancelar, negar el
 * permiso o cerrar la pantalla no cambian el código ni lo que se había propuesto.
 */
import { TestBed } from '@angular/core/testing';
import { BarcodeScanner } from '../../data/capacitor-barcode-scanner';
import { PRODUCT_LOOKUP_KIND, type ProductDraft, type ProductLookupResult } from '../../domain/product-lookup';
import { LookupFoodByBarcodeUseCase } from '../../domain/use-cases/lookup-food-by-barcode.use-case';
import { BarcodeLookupComponent, type BarcodePrefill } from './barcode-lookup.component';

const GTIN = '7790895000782';
const OTHER_GTIN = '4006381333931';

const draft: ProductDraft = {
  name: 'Galletitas de agua',
  brands: 'Vento',
  kcalPer100g: 420,
  servingGrams: 30,
  servingLabel: '2 galletitas',
};

const REMOTE_MESSAGE = 'Encontramos el producto en Open Food Facts. Revisá los datos y guardalo con Guardar.';
const INVALID_MESSAGE = 'Ese código no es válido: tiene que tener 8, 12 o 13 dígitos.';

const lookup = { execute: jest.fn<Promise<ProductLookupResult>, [string]>() };
const scanner = { isAvailable: jest.fn<Promise<boolean>, []>(), scan: jest.fn<Promise<string | null>, []>() };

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

function type(root: HTMLElement, code: string): void {
  const input = byLabel(root, 'Código de barras');
  input.value = code;
  input.dispatchEvent(new Event('input'));
}

/** Las promesas resuelven fuera del ciclo: se deja correr lo pendiente y se repinta. */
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
  const emitted = { prefill: [] as BarcodePrefill[], discarded: 0 };
  fixture.componentInstance.prefill.subscribe((value) => emitted.prefill.push(value));
  fixture.componentInstance.discarded.subscribe(() => (emitted.discarded += 1));
  return { fixture, root, emitted };
}

/** Una propuesta previa ya emitida: la cámara no la puede tocar si se cancela. */
async function proposeBySearch(rendered: ReturnType<typeof render>): Promise<void> {
  lookup.execute.mockResolvedValueOnce({ kind: PRODUCT_LOOKUP_KIND.REMOTE, gtin: GTIN, draft });
  type(rendered.root, GTIN);
  rendered.fixture.detectChanges();
  byLabel(rendered.root, 'Código de barras').dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
  );
  await settle(rendered.fixture);
}

describe('BarcodeLookupComponent con la cámara de Android', () => {
  beforeEach(() => {
    lookup.execute.mockReset();
    scanner.isAvailable.mockReset();
    scanner.scan.mockReset();
    scanner.isAvailable.mockResolvedValue(false);
    TestBed.configureTestingModule({
      providers: [
        { provide: LookupFoodByBarcodeUseCase, useValue: lookup },
        { provide: BarcodeScanner, useValue: scanner },
      ],
    });
    TestBed.overrideComponent(BarcodeLookupComponent, {
      set: { providers: [{ provide: BarcodeScanner, useValue: scanner }] },
    });
  });

  it('sin escáner disponible no hay botón de cámara y la entrada numérica sigue igual', async () => {
    const rendered = render();
    await settle(rendered.fixture);

    expect(button(rendered.root, 'Escanear el código de barras')).toBeUndefined();
    expect(byLabel(rendered.root, 'Código de barras').inputMode).toBe('numeric');
    expect(scanner.scan).not.toHaveBeenCalled();
  });

  it('escanea con la cámara y sigue el flujo de búsqueda con el código escaneado', async () => {
    scanner.isAvailable.mockResolvedValue(true);
    scanner.scan.mockResolvedValue(` ${GTIN} `);
    lookup.execute.mockResolvedValue({ kind: PRODUCT_LOOKUP_KIND.REMOTE, gtin: GTIN, draft });
    const rendered = render();
    await settle(rendered.fixture);

    press(rendered.root, 'Escanear el código de barras');
    await settle(rendered.fixture);

    const input = byLabel(rendered.root, 'Código de barras');
    expect(input.parentElement).toBe(button(rendered.root, 'Escanear el código de barras')?.parentElement);
    expect(rendered.root.textContent).toContain('usá el ícono para leerlo con la cámara');
    expect(scanner.scan).toHaveBeenCalledTimes(1);
    expect(byLabel(rendered.root, 'Código de barras').value).toBe(GTIN);
    expect(lookup.execute).toHaveBeenCalledWith(GTIN);
    expect(rendered.emitted.prefill).toEqual([{ gtin: GTIN, draft }]);
    expect(rendered.root.textContent).toContain(REMOTE_MESSAGE);
  });

  it('un código escaneado que no es GTIN va a la carga manual sin consultar al proveedor', async () => {
    scanner.isAvailable.mockResolvedValue(true);
    scanner.scan.mockResolvedValue('ABC-123');
    const rendered = render();
    await settle(rendered.fixture);

    press(rendered.root, 'Escanear el código de barras');
    await settle(rendered.fixture);

    expect(lookup.execute).not.toHaveBeenCalled();
    expect(byLabel(rendered.root, 'Código de barras').value).toBe('ABC-123');
    expect(rendered.root.textContent).toContain(INVALID_MESSAGE);
    expect(rendered.emitted.prefill).toEqual([]);

    press(rendered.root, 'Cargar el alimento a mano');
    expect(rendered.emitted.prefill).toEqual([{}]);
  });

  it('cancelar la cámara (o negar el permiso, que llega igual) deja el código y lo propuesto como estaban', async () => {
    scanner.isAvailable.mockResolvedValue(true);
    const rendered = render();
    await settle(rendered.fixture);
    await proposeBySearch(rendered);
    const discardedBefore = rendered.emitted.discarded;

    scanner.scan.mockResolvedValue(null);
    press(rendered.root, 'Escanear el código de barras');
    await settle(rendered.fixture);

    expect(byLabel(rendered.root, 'Código de barras').value).toBe(GTIN);
    expect(rendered.emitted.prefill).toEqual([{ gtin: GTIN, draft }]);
    expect(rendered.emitted.discarded).toBe(discardedBefore);
    expect(rendered.root.textContent).toContain(REMOTE_MESSAGE);
  });

  it('un escaneo que falla tampoco cambia nada ni rompe la pantalla', async () => {
    scanner.isAvailable.mockResolvedValue(true);
    const rendered = render();
    await settle(rendered.fixture);
    await proposeBySearch(rendered);
    const discardedBefore = rendered.emitted.discarded;

    // El adaptador ya convierte cancelar y negar el permiso en "no hay código" (se prueba ahí); acá
    // queda el rechazo defensivo. Se marca manejado en la misma vuelta para que zone.js no lo reporte
    // como rechazo suelto antes de que el componente lo atienda.
    scanner.scan.mockImplementation(() => {
      const failed = Promise.reject(new Error('OS-PLUG-BARC-0007'));
      failed.catch(() => undefined);
      return failed;
    });
    press(rendered.root, 'Escanear el código de barras');
    await settle(rendered.fixture);

    expect(byLabel(rendered.root, 'Código de barras').value).toBe(GTIN);
    expect(rendered.emitted.prefill).toEqual([{ gtin: GTIN, draft }]);
    expect(rendered.emitted.discarded).toBe(discardedBefore);
    expect(button(rendered.root, 'Escanear el código de barras')).toBeDefined();
  });

  it('no abre una segunda cámara mientras la primera está abierta', async () => {
    scanner.isAvailable.mockResolvedValue(true);
    let finishScan: ((code: string | null) => void) | undefined;
    scanner.scan.mockImplementation(() => new Promise<string | null>((resolve) => (finishScan = resolve)));
    lookup.execute.mockResolvedValue({ kind: PRODUCT_LOOKUP_KIND.INVALID_CODE });
    const rendered = render();
    await settle(rendered.fixture);

    press(rendered.root, 'Escanear el código de barras');
    await settle(rendered.fixture);
    press(rendered.root, 'Escanear el código de barras');
    await settle(rendered.fixture);

    expect(scanner.scan).toHaveBeenCalledTimes(1);

    finishScan?.(null);
    await settle(rendered.fixture);
  });

  it('un resultado que llega después de cambiar el código no lo pisa', async () => {
    scanner.isAvailable.mockResolvedValue(true);
    let finishScan: ((code: string | null) => void) | undefined;
    scanner.scan.mockImplementation(() => new Promise<string | null>((resolve) => (finishScan = resolve)));
    const rendered = render();
    await settle(rendered.fixture);

    press(rendered.root, 'Escanear el código de barras');
    await settle(rendered.fixture);
    type(rendered.root, OTHER_GTIN);
    rendered.fixture.detectChanges();

    finishScan?.(GTIN);
    await settle(rendered.fixture);

    expect(byLabel(rendered.root, 'Código de barras').value).toBe(OTHER_GTIN);
    expect(lookup.execute).not.toHaveBeenCalled();
    expect(rendered.emitted.prefill).toEqual([]);
  });

  it('un resultado que llega después de cerrar la pantalla no se usa', async () => {
    scanner.isAvailable.mockResolvedValue(true);
    let finishScan: ((code: string | null) => void) | undefined;
    scanner.scan.mockImplementation(() => new Promise<string | null>((resolve) => (finishScan = resolve)));
    const rendered = render();
    await settle(rendered.fixture);

    press(rendered.root, 'Escanear el código de barras');
    await settle(rendered.fixture);
    rendered.fixture.destroy();

    finishScan?.(GTIN);
    await new Promise<void>((resolve) => setTimeout(resolve));
    await new Promise<void>((resolve) => setTimeout(resolve));

    expect(lookup.execute).not.toHaveBeenCalled();
    expect(rendered.emitted.prefill).toEqual([]);
  });
});
