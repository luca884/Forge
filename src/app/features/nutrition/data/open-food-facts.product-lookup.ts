import { InjectionToken, Injectable, inject } from '@angular/core';
import { MAX_KCAL_PER_100G, MAX_MACROS_PER_100G, MAX_SERVING_LABEL_LENGTH } from '../domain/food.entity';
import { MAX_MEAL_GRAMS } from '../domain/meal-entry.entity';
import { PRODUCT_SOURCE_KIND, ProductLookupSource, type ProductDraft, type ProductSourceResult } from '../domain/product-lookup';

/**
 * Consulta pública de lectura a Open Food Facts para precargar un producto. Al proveedor solo le va
 * el código del envase: sin cuenta, sin clave, sin cookies y sin nada del usuario (D2.10, D11).
 *
 * No es fuente de verdad: el piloto (D3) encontró valores cambiados entre sí, así que lo que vuelve
 * es un borrador editable que el usuario ve y confirma. Tampoco se guarda acá: consultar no escribe.
 */
const PRODUCT_HOST = 'https://world.openfoodfacts.org';
const PRODUCT_FIELDS = 'product_name,brands,serving_quantity,serving_size,nutriments';
/** Tope de espera: pasado ese tiempo se da por falla de red y se sigue por la carga manual. */
const PRODUCT_TIMEOUT_MS = 8000;

/** Lo mínimo que la consulta necesita de una respuesta HTTP. */
export interface ProductLookupResponse {
  readonly ok: boolean;
  readonly status: number;
  json(): Promise<unknown>;
}

/** El pedido tal como sale: sin credenciales, sin caché, sin redirecciones, sin referrer y con su propio corte por tiempo. */
export interface ProductLookupRequestInit {
  readonly signal: AbortSignal;
  readonly credentials: 'omit';
  readonly cache: 'no-store';
  readonly redirect: 'error';
  readonly referrerPolicy: 'no-referrer';
  readonly headers: Readonly<Record<string, string>>;
}

/** Lo mínimo que la consulta usa de `fetch`: así se prueba con documentos fijos y sin red. */
export type ProductLookupFetch = (url: string, init: ProductLookupRequestInit) => Promise<ProductLookupResponse>;

export const PRODUCT_LOOKUP_FETCH = new InjectionToken<ProductLookupFetch>('ProductLookupFetch', {
  providedIn: 'root',
  factory: () => (url, init) => fetch(url, init),
});

/** Cuarteto de los nutrimentos por 100 g, tal como los nombra el proveedor. */
const NUTRIMENT = {
  KCAL: 'energy-kcal_100g',
  PROTEIN: 'proteins_100g',
  CARBS: 'carbohydrates_100g',
  FAT: 'fat_100g',
} as const;

/** Unidades que no son gramos: un envase en mililitros no se convierte a gramos. */
const OTHER_UNIT = /\b(ml|cl|dl|cc|l|litros?|litres?|liters?|oz|onzas?|fl)\b/i;
/**
 * Gramos dichos de forma explícita en el texto del envase ("30 g", "1,5 g", "2 gramos"). El número
 * no puede venir pegado a otro número ni a un signo: un peso negativo no se lee como positivo.
 */
const GRAMS_IN_TEXT = /(?:^|[^\d.,-])(\d+(?:[.,]\d+)?)\s*(?:g|gr|grs|gramos?|grams?)\b/i;
/** Un texto que solo dice gramos no agrega nada como medida casera. */
const ONLY_GRAMS = /^\d+(?:[.,]\d+)?\s*(?:g|gr|grs|gramos?|grams?)$/i;

@Injectable()
export class OpenFoodFactsProductLookup extends ProductLookupSource {
  private readonly send = inject(PRODUCT_LOOKUP_FETCH);

  async findByGtin(gtin: string): Promise<ProductSourceResult> {
    const controller = new AbortController();
    // El plazo corre hasta el final del cuerpo: `fetch` resuelve con los encabezados, y un documento
    // que se queda a mitad de camino también tiene que terminar en falla de red.
    const timeout = setTimeout(() => controller.abort(), PRODUCT_TIMEOUT_MS);
    try {
      let response: ProductLookupResponse;
      try {
        response = await this.send(`${PRODUCT_HOST}/api/v2/product/${encodeURIComponent(gtin)}.json?fields=${PRODUCT_FIELDS}`, {
          signal: controller.signal,
          credentials: 'omit',
          cache: 'no-store',
          redirect: 'error',
          referrerPolicy: 'no-referrer',
          headers: { Accept: 'application/json' },
        });
      } catch {
        // Sin red, corte por tiempo o pedido que ni salió: no es lo mismo que un error del proveedor.
        return { kind: PRODUCT_SOURCE_KIND.NETWORK };
      }
      // 404 es "no lo tiene"; 401, 403, 429, 500 y cualquier otro son respuestas inválidas.
      if (!response.ok) return { kind: response.status === 404 ? PRODUCT_SOURCE_KIND.NOT_FOUND : PRODUCT_SOURCE_KIND.PROVIDER };
      try {
        return readAnswer(await response.json());
      } catch (error) {
        // El cuerpo cortado por el plazo es falta de red; un JSON roto es respuesta inválida.
        return { kind: controller.signal.aborted || isAbortError(error) ? PRODUCT_SOURCE_KIND.NETWORK : PRODUCT_SOURCE_KIND.PROVIDER };
      }
    } finally {
      clearTimeout(timeout);
    }
  }
}

function readAnswer(answer: unknown): ProductSourceResult {
  const body = asRecord(answer);
  if (body === null) return { kind: PRODUCT_SOURCE_KIND.PROVIDER };
  const status = readNumber(body['status']);
  if (status === undefined) return { kind: PRODUCT_SOURCE_KIND.PROVIDER };
  // Solo el 0 del proveedor es "no lo conozco"; un estado que no es 0 ni 1 es un documento roto.
  if (status === 0) return { kind: PRODUCT_SOURCE_KIND.NOT_FOUND };
  if (status !== 1) return { kind: PRODUCT_SOURCE_KIND.PROVIDER };
  const product = asRecord(body['product']);
  if (product === null) return { kind: PRODUCT_SOURCE_KIND.PROVIDER };
  const draft = readDraft(product);
  // Un producto sin nombre ni marca no deja nada que precargar: es una respuesta rota, no un hallazgo.
  if (draft.name === undefined && draft.brands === undefined) return { kind: PRODUCT_SOURCE_KIND.PROVIDER };
  return { kind: PRODUCT_SOURCE_KIND.FOUND, draft };
}

function readDraft(product: Record<string, unknown>): ProductDraft {
  const name = readText(product['product_name']);
  const brands = readText(product['brands']);
  const serving = readServing(product['serving_size'], product['serving_quantity']);
  const nutriments = asRecord(product['nutriments']);
  const kcal = readFoodValue(nutriments?.[NUTRIMENT.KCAL], MAX_KCAL_PER_100G);
  const protein = readFoodValue(nutriments?.[NUTRIMENT.PROTEIN], MAX_MACROS_PER_100G);
  const carbs = readFoodValue(nutriments?.[NUTRIMENT.CARBS], MAX_MACROS_PER_100G);
  const fat = readFoodValue(nutriments?.[NUTRIMENT.FAT], MAX_MACROS_PER_100G);
  // Campo por campo: lo que el documento no dice, o dice mal, no llega ni vacío ni en cero.
  return {
    ...(name === undefined ? {} : { name }),
    ...(brands === undefined ? {} : { brands }),
    ...(kcal === undefined ? {} : { kcalPer100g: kcal }),
    ...(protein === undefined ? {} : { proteinPer100g: protein }),
    ...(carbs === undefined ? {} : { carbsPer100g: carbs }),
    ...(fat === undefined ? {} : { fatPer100g: fat }),
    ...(serving.grams === undefined ? {} : { servingGrams: serving.grams }),
    ...(serving.label === undefined ? {} : { servingLabel: serving.label }),
  };
}

interface Serving {
  readonly grams?: number;
  readonly label?: string;
}

/**
 * La porción dicha por el envase. Los gramos salen solo de una expresión en gramos: el texto
 * solo de una unidad de gramos explícita: el texto del envase ("30 g", "1 pote (190 g)") o el monto
 * de la porción cuando él mismo la dice ("30 g"). Un monto suelto no es peso: no se sabe si son
 * gramos, mililitros o cucharadas, así que falta. La medida casera sin gramos no sirve como
 * alimento (T1): en ese caso tampoco se precarga.
 */
function readServing(rawSize: unknown, rawQuantity: unknown): Serving {
  const size = readText(rawSize);
  const quantityText = typeof rawQuantity === 'string' ? rawQuantity : undefined;
  if (hasOtherUnit(size) || hasOtherUnit(quantityText)) return {};
  const grams = gramsIn(size) ?? gramsIn(quantityText);
  if (grams === undefined || grams <= 0 || grams > MAX_MEAL_GRAMS) return {};
  return { grams, ...readServingLabel(size) };
}

/** La medida casera es el texto del envase tal cual, salvo que solo repita los gramos. */
function readServingLabel(size: string | undefined): Pick<Serving, 'label'> {
  if (size === undefined || ONLY_GRAMS.test(size) || size.length > MAX_SERVING_LABEL_LENGTH) return {};
  return { label: size };
}

function hasOtherUnit(text: string | undefined): boolean {
  return text !== undefined && OTHER_UNIT.test(text);
}

function gramsIn(text: string | undefined): number | undefined {
  if (text === undefined) return undefined;
  return readNumber(GRAMS_IN_TEXT.exec(text)?.[1]);
}

/** Un corte por plazo, no un documento roto: el error llega con el nombre `AbortError`. */
function isAbortError(error: unknown): boolean {
  return asRecord(error)?.['name'] === 'AbortError';
}

/** Un número de comida: finito, no negativo y hasta el tope que admite el alimento. */
function readFoodValue(raw: unknown, max: number): number | undefined {
  const value = readNumber(raw);
  return value === undefined || value < 0 || value > max ? undefined : value;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null;
}

function readText(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const text = raw.trim().replace(/\s+/g, ' ');
  return text === '' ? undefined : text;
}

function readNumber(raw: unknown): number | undefined {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : undefined;
  if (typeof raw !== 'string') return undefined;
  const text = raw.trim().replace(',', '.');
  if (!/^-?\d+(?:\.\d+)?$/.test(text)) return undefined;
  const value = Number(text);
  return Number.isFinite(value) ? value : undefined;
}
