import { Injectable, inject } from '@angular/core';
import { ForgeDatabaseService } from '@core/db/forge-database.service';
import type { SavedPlate } from '../domain/saved-plate.entity';
import { SavedPlateRepository } from '../domain/saved-plate.repository';

@Injectable()
export class DexieSavedPlateRepository extends SavedPlateRepository {
  private readonly db = inject(ForgeDatabaseService);

  // La fila tiene la misma forma que la entidad: solo texto, números y la lista de alimentos. Si el
  // plato no nombra el favorito, queda el guardado: se lee y se escribe en la misma transacción,
  // así un toque de estrella que llega en el medio no se pierde.
  async save(plate: SavedPlate): Promise<SavedPlate> {
    // Cadena de promesas y no `async`: dentro de una transacción de Dexie, como en el resto del proyecto.
    return this.db.transaction('rw', this.db.savedPlates, () =>
      ((plate.favorite === undefined ? this.db.savedPlates.get(plate.id) : Promise.resolve(undefined)) as Promise<SavedPlate | undefined>).then((stored) => {
        const written = stored?.favorite === undefined ? plate : { ...plate, favorite: stored.favorite };
        return this.db.savedPlates.put(written).then(() => written);
      }),
    );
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

  // La existencia se mira aparte: pedir el valor que ya tiene (doble toque) no es "no existe".
  async setFavorite(id: string, favorite: boolean): Promise<boolean> {
    return this.db.transaction('rw', this.db.savedPlates, () =>
      this.db.savedPlates.get(id).then((stored) =>
        stored === undefined ? false : this.db.savedPlates.put({ ...stored, favorite }).then(() => true),
      ),
    );
  }

  async delete(id: string): Promise<void> {
    await this.db.savedPlates.delete(id);
  }
}
