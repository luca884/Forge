import { Injectable, inject } from '@angular/core';
import { ForgeDatabaseService } from '@core/db/forge-database.service';
import type { BodyEntry } from '../domain/body-entry.entity';
import { BodyEntryRepository } from '../domain/body-entry.repository';

@Injectable()
export class DexieBodyEntryRepository extends BodyEntryRepository {
  private readonly db = inject(ForgeDatabaseService);

  // La fila tiene la misma forma que la entidad: solo texto y números.
  async save(entry: BodyEntry): Promise<void> {
    await this.db.bodyEntries.put(entry);
  }

  async move(entry: BodyEntry, previousId: string): Promise<void> {
    const table = this.db.bodyEntries;
    // Promesas de Dexie encadenadas, no awaits seguidos: un await nativo puede perder la zona de la
    // transacción (zone.js) y cerrarla antes de tiempo (ver dexie-backup-store.ts).
    await this.db.transaction('rw', table, () => table.put(entry).then(() => table.delete(previousId)));
  }

  async get(id: string): Promise<BodyEntry | null> {
    return (await this.db.bodyEntries.get(id)) ?? null;
  }

  async latest(): Promise<BodyEntry | null> {
    return (await this.db.bodyEntries.orderBy('id').last()) ?? null;
  }

  async delete(id: string): Promise<void> {
    await this.db.bodyEntries.delete(id);
  }

  listRange(fromId: string, toId: string): Promise<BodyEntry[]> {
    return this.db.bodyEntries.where('id').between(fromId, toId, true, true).toArray();
  }
}
