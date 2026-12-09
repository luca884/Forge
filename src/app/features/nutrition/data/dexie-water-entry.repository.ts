import { Injectable, inject } from '@angular/core';
import { ForgeDatabaseService } from '@core/db/forge-database.service';
import type { WaterEntry } from '../domain/water-entry.entity';
import { WaterEntryRepository } from '../domain/water-entry.repository';

@Injectable()
export class DexieWaterEntryRepository extends WaterEntryRepository {
  private readonly db = inject(ForgeDatabaseService);

  // La fila tiene la misma forma que la entidad: solo texto y números.
  async save(entry: WaterEntry): Promise<void> {
    await this.db.waterEntries.put(entry);
  }

  async delete(id: string): Promise<void> {
    await this.db.waterEntries.delete(id);
  }

  async listByDay(day: string): Promise<WaterEntry[]> {
    const rows = await this.db.waterEntries.where('day').equals(day).toArray();
    return rows.sort((a, b) => a.createdAt - b.createdAt);
  }
}
