import type { WaterEntry } from './water-entry.entity';

export abstract class WaterEntryRepository {
  /** Guarda el registro; si ya había uno con ese `id`, lo reemplaza entero. */
  abstract save(entry: WaterEntry): Promise<void>;
  /** Borra el registro; si no existe, no cambia nada. */
  abstract delete(id: string): Promise<void>;
  /** Registros del día (AAAA-MM-DD), por hora de creación. */
  abstract listByDay(day: string): Promise<WaterEntry[]>;
}
