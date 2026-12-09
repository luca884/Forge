import { DomainError } from '@core/shared/domain/errors/domain-error';
import type { MealEntry } from './meal-entry.entity';

export class MealEntryNotFoundError extends DomainError {
  constructor() {
    super('No existe esa comida.', 'MealEntryNotFoundError');
  }
}

export abstract class MealEntryRepository {
  /** Guarda la comida; si ya había una con ese `id`, la reemplaza entera. */
  abstract save(entry: MealEntry): Promise<void>;
  /** Guarda todas las comidas o ninguna: si una falla, no queda escrita ninguna. */
  abstract saveAll(entries: readonly MealEntry[]): Promise<void>;
  abstract get(id: string): Promise<MealEntry | null>;
  abstract delete(id: string): Promise<void>;
  /** Borra todas las comidas con esos ids en una transacción; los ids que no existen se ignoran. */
  abstract deleteAll(ids: readonly string[]): Promise<void>;
  /** Comidas entre `fromDay` y `toDay` (AAAA-MM-DD, incluidos), por día y luego por hora de guardado. */
  abstract listRange(fromDay: string, toDay: string): Promise<MealEntry[]>;
}
