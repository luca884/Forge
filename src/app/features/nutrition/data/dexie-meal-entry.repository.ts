import { Injectable, inject } from '@angular/core';
import { ForgeDatabaseService } from '@core/db/forge-database.service';
import type { MealEntry } from '../domain/meal-entry.entity';
import { MealEntryRepository } from '../domain/meal-entry.repository';

@Injectable()
export class DexieMealEntryRepository extends MealEntryRepository {
  private readonly db = inject(ForgeDatabaseService);

  async save(entry: MealEntry): Promise<void> {
    await this.db.mealEntries.put(entry);
  }

  async saveAll(entries: readonly MealEntry[]): Promise<void> {
    await this.db.transaction('rw', this.db.mealEntries, () => this.db.mealEntries.bulkPut([...entries]));
  }

  async get(id: string): Promise<MealEntry | null> {
    return (await this.db.mealEntries.get(id)) ?? null;
  }

  async delete(id: string): Promise<void> {
    await this.db.mealEntries.delete(id);
  }

  async deleteAll(ids: readonly string[]): Promise<void> {
    await this.db.transaction('rw', this.db.mealEntries, () => this.db.mealEntries.bulkDelete([...ids]));
  }

  async listRange(fromDay: string, toDay: string): Promise<MealEntry[]> {
    const rows = await this.db.mealEntries.where('day').between(fromDay, toDay, true, true).toArray();
    return rows.sort((a, b) => a.day.localeCompare(b.day) || a.updatedAt - b.updatedAt);
  }
}
