import { Injectable, inject } from '@angular/core';
import { isGtin, normalizeGtin } from '../food-barcode';
import { FoodRepository } from '../food.repository';
import {
  PRODUCT_LOOKUP_KIND,
  PRODUCT_SOURCE_KIND,
  ProductLookupSource,
  type ProductLookupResult,
} from '../product-lookup';

/**
 * Busca el producto que se va a comer a partir del código del envase.
 *
 * Primero el catálogo local por GTIN: si el usuario ya lo tiene guardado, gana lo guardado con sus
 * correcciones y no se consulta a nadie. Solo si no está se le pregunta al proveedor, que devuelve
 * un borrador para precargar. Nada de esto escribe: la búsqueda no llama a `SaveFoodUseCase` ni
 * toca la base, y lo que vuelve se guarda recién con "Guardar" (T3).
 */
@Injectable()
export class LookupFoodByBarcodeUseCase {
  private readonly foods = inject(FoodRepository);
  private readonly source = inject(ProductLookupSource);

  async execute(rawCode: string): Promise<ProductLookupResult> {
    const gtin = normalizeGtin(rawCode);
    if (!isGtin(gtin)) return { kind: PRODUCT_LOOKUP_KIND.INVALID_CODE };

    const stored = await this.foods.findByGtin(gtin);
    if (stored !== null) return { kind: PRODUCT_LOOKUP_KIND.LOCAL, gtin, food: stored };

    const found = await this.source.findByGtin(gtin);
    if (found.kind === PRODUCT_SOURCE_KIND.FOUND) return { kind: PRODUCT_LOOKUP_KIND.REMOTE, gtin, draft: found.draft };
    if (found.kind === PRODUCT_SOURCE_KIND.NETWORK) return { kind: PRODUCT_LOOKUP_KIND.NETWORK };
    if (found.kind === PRODUCT_SOURCE_KIND.PROVIDER) return { kind: PRODUCT_LOOKUP_KIND.PROVIDER };
    return { kind: PRODUCT_LOOKUP_KIND.NOT_FOUND };
  }
}
