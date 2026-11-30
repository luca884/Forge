import type { Food } from './food.entity';

export abstract class FoodRepository {
  /** Guarda el alimento; si ya había uno con ese `id`, lo reemplaza entero. */
  abstract save(food: Food): Promise<void>;
  abstract get(id: string): Promise<Food | null>;
  /** El alimento cuyo nombre normalizado es `nameKey` (ver `foodNameKey`), o null. */
  abstract findByNameKey(nameKey: string): Promise<Food | null>;
  /** El alimento con ese código de barras ya normalizado (ver `normalizeGtin`), o null. */
  abstract findByGtin(gtin: string): Promise<Food | null>;
  /** Todo el catálogo, ordenado por nombre normalizado. */
  abstract list(): Promise<Food[]>;
  /** Borra del catálogo; las comidas ya registradas conservan su copia de los valores. */
  abstract delete(id: string): Promise<void>;
}
