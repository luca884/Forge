import { Injectable, inject } from '@angular/core';
import { ForgeDatabaseService } from '@core/db/forge-database.service';
import type { SavedPlate } from '../domain/saved-plate.entity';
import { SavedPlateRepository } from '../domain/saved-plate.repository';

@Injectable()
export class DexieSavedPlateRepository extends SavedPlateRepository {
  private readonly db = inject(ForgeDatabaseService);

  // La fila tiene la misma forma que la entidad: solo texto, números y la lista de alimentos.
  async save(plate: SavedPlate): Promise<void> {
    await this.db.savedPlates.put(plate);
  }

  async get(id: string): Promise<SavedPlate | null> {
    return (await this.db.savedPlates.get(id)) ?? null;
  }

  async findByNameKey(nameKey: string): Promise<SavedPlate | null> {
    return (await this.db.savedPlates.where('nameKey').equals(nameKey).first()) ?? null;
  }

  list(): Promise<SavedPlate[]> {
    return this.db.savedPlates.orderBy('nameKey').toArray();
  }

  async setFavorite(id: string, favorite: boolean): Promise<boolean> {
    return (await this.db.savedPlates.update(id, { favorite })) > 0;
  }

  async delete(id: string): Promise<void> {
    await this.db.savedPlates.delete(id);
  }
}
