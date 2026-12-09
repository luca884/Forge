import type { SavedPlate } from './saved-plate.entity';

export abstract class SavedPlateRepository {
  /**
   * Guarda el plato; si ya había uno con ese `id`, lo reemplaza entero salvo el favorito: si el
   * plato no lo nombra, queda el guardado (leído y escrito en la misma transacción). Devuelve el
   * plato tal como quedó escrito, con el favorito conservado.
   */
  abstract save(plate: SavedPlate): Promise<SavedPlate>;
  abstract get(id: string): Promise<SavedPlate | null>;
  /** El plato cuyo nombre normalizado es `nameKey` (ver `savedPlateNameKey`), o null. */
  abstract findByNameKey(nameKey: string): Promise<SavedPlate | null>;
  /** Todos los platos, ordenados por nombre normalizado. */
  abstract list(): Promise<SavedPlate[]>;
  /** Cambia solo la marca de favorito del plato. `false` cuando no existe: no escribe nada. */
  abstract setFavorite(id: string, favorite: boolean): Promise<boolean>;
  /** Borra el plato; las comidas ya registradas con él no cambian. */
  abstract delete(id: string): Promise<void>;
}
