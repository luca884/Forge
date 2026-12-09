import type { SavedPlate } from './saved-plate.entity';

export abstract class SavedPlateRepository {
  /** Guarda el plato; si ya había uno con ese `id`, lo reemplaza entero. */
  abstract save(plate: SavedPlate): Promise<void>;
  abstract get(id: string): Promise<SavedPlate | null>;
  /** El plato cuyo nombre normalizado es `nameKey` (ver `savedPlateNameKey`), o null. */
  abstract findByNameKey(nameKey: string): Promise<SavedPlate | null>;
  /** Todos los platos, ordenados por nombre normalizado. */
  abstract list(): Promise<SavedPlate[]>;
  /** Borra el plato; las comidas ya registradas con él no cambian. */
  abstract delete(id: string): Promise<void>;
}
