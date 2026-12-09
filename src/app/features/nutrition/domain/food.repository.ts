import { DomainError } from '@core/shared/domain/errors/domain-error';
import type { Food } from './food.entity';

export class FoodNotFoundError extends DomainError {
  constructor() {
    super('No existe ese alimento.', 'FoodNotFoundError');
  }
}

export abstract class FoodRepository {
  /**
   * Guarda el alimento; si ya había uno con ese `id`, lo reemplaza entero salvo el favorito: si el
   * alimento no lo nombra, queda el guardado (leído y escrito en la misma transacción). Devuelve
   * el alimento tal como quedó escrito, con el favorito conservado.
   */
  abstract save(food: Food): Promise<Food>;
  abstract get(id: string): Promise<Food | null>;
  /** El alimento cuyo nombre normalizado es `nameKey` (ver `foodNameKey`), o null. */
  abstract findByNameKey(nameKey: string): Promise<Food | null>;
  /** El alimento con ese código de barras ya normalizado (ver `normalizeGtin`), o null. */
  abstract findByGtin(gtin: string): Promise<Food | null>;
  /** Todo el catálogo, ordenado por nombre normalizado. */
  abstract list(): Promise<Food[]>;
  /** Cambia solo la marca de favorito del alimento. `false` cuando no existe: no escribe nada. */
  abstract setFavorite(id: string, favorite: boolean): Promise<boolean>;
  /** Borra del catálogo; las comidas ya registradas conservan su copia de los valores. */
  abstract delete(id: string): Promise<void>;
}
