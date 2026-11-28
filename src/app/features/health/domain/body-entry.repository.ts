import type { BodyEntry } from './body-entry.entity';

export abstract class BodyEntryRepository {
  /** Guarda el registro del día; si ese día ya tenía uno, lo reemplaza entero. */
  abstract save(entry: BodyEntry): Promise<void>;
  /** El registro del día local `id` (AAAA-MM-DD), o null si ese día no tiene. */
  abstract get(id: string): Promise<BodyEntry | null>;
  /** El registro del día más reciente, o null si no hay ninguno. */
  abstract latest(): Promise<BodyEntry | null>;
  abstract delete(id: string): Promise<void>;
  /** Registros entre `fromId` y `toId`, ambos incluidos, del más viejo al más nuevo. */
  abstract listRange(fromId: string, toId: string): Promise<BodyEntry[]>;
}
