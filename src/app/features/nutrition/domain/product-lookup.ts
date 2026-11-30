import type { Food } from './food.entity';

/**
 * Lo que el proveedor puede aportar de un producto, ya como candidatos editables. Cada campo falta
 * de verdad cuando el envase no lo dice o el valor no sirve: nunca se rellena con cero.
 *
 * `name` y `brands` van por separado porque cómo se arma el nombre del alimento es decisión del
 * formulario (T3), no de esta consulta.
 */
export interface ProductDraft {
  readonly name?: string;
  readonly brands?: string;
  readonly kcalPer100g?: number;
  readonly proteinPer100g?: number;
  readonly carbsPer100g?: number;
  readonly fatPer100g?: number;
  /**
   * Gramos de la porción del envase. Solo existen cuando el documento dice gramos de forma
   * explícita: un envase en mililitros o en unidades sueltas no se convierte a gramos.
   */
  readonly servingGrams?: number;
  /** Medida casera tal como la escribe el envase ("2 galletitas"); necesita los gramos. */
  readonly servingLabel?: string;
}

/** Lo que puede responder una consulta de producto por código. */
export const PRODUCT_SOURCE_KIND = {
  FOUND: 'found',
  NOT_FOUND: 'not-found',
  NETWORK: 'network',
  PROVIDER: 'provider',
} as const;

export interface ProductSourceFound {
  readonly kind: typeof PRODUCT_SOURCE_KIND.FOUND;
  readonly draft: ProductDraft;
}

export interface ProductSourceNotFound {
  readonly kind: typeof PRODUCT_SOURCE_KIND.NOT_FOUND;
}

/** No se pudo llegar al proveedor: sin red, tiempo agotado o el pedido ni siquiera salió. */
export interface ProductSourceNetworkFailure {
  readonly kind: typeof PRODUCT_SOURCE_KIND.NETWORK;
}

/** El proveedor contestó algo que no sirve: HTTP de error, respuesta rota o nada que precargar. */
export interface ProductSourceProviderFailure {
  readonly kind: typeof PRODUCT_SOURCE_KIND.PROVIDER;
}

export type ProductSourceResult =
  | ProductSourceFound
  | ProductSourceNotFound
  | ProductSourceNetworkFailure
  | ProductSourceProviderFailure;

/**
 * Puerto hacia el proveedor de productos. Solo se le pregunta por un código ya normalizado y
 * válido, y nunca se le manda nada del usuario (D2.10): sin cuenta, sin cookies, sin datos del
 * teléfono. Consultar no guarda: lo que vuelve se precarga y el usuario decide.
 */
export abstract class ProductLookupSource {
  abstract findByGtin(gtin: string): Promise<ProductSourceResult>;
}

/**
 * Resultado de la búsqueda por código del envase. `local` es lo que el usuario ya tiene guardado
 * (con sus correcciones, que ganan) y `remote` es solo un borrador para precargar. Los otros cuatro
 * son finales distintos y todos dejan seguir por la carga manual; el mensaje de cada uno es de T3.
 */
export const PRODUCT_LOOKUP_KIND = {
  LOCAL: 'local',
  REMOTE: 'remote',
  NOT_FOUND: 'not-found',
  NETWORK: 'network',
  PROVIDER: 'provider',
  INVALID_CODE: 'invalid-code',
} as const;

export interface ProductLookupLocal {
  readonly kind: typeof PRODUCT_LOOKUP_KIND.LOCAL;
  readonly gtin: string;
  readonly food: Food;
}

export interface ProductLookupRemote {
  readonly kind: typeof PRODUCT_LOOKUP_KIND.REMOTE;
  readonly gtin: string;
  readonly draft: ProductDraft;
}

/** El proveedor no conoce ese código. */
export interface ProductLookupNotFound {
  readonly kind: typeof PRODUCT_LOOKUP_KIND.NOT_FOUND;
}

/** No hubo forma de preguntar: sin red o el proveedor no contestó a tiempo. */
export interface ProductLookupNetworkFailure {
  readonly kind: typeof PRODUCT_LOOKUP_KIND.NETWORK;
}

/** El proveedor contestó un error o algo que no se puede leer. */
export interface ProductLookupProviderFailure {
  readonly kind: typeof PRODUCT_LOOKUP_KIND.PROVIDER;
}

/** El código escrito no es un GTIN: ni siquiera se busca. */
export interface ProductLookupInvalidCode {
  readonly kind: typeof PRODUCT_LOOKUP_KIND.INVALID_CODE;
}

export type ProductLookupResult =
  | ProductLookupLocal
  | ProductLookupRemote
  | ProductLookupNotFound
  | ProductLookupNetworkFailure
  | ProductLookupProviderFailure
  | ProductLookupInvalidCode;
