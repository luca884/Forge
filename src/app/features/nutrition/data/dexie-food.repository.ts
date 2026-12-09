import { Injectable, inject } from '@angular/core';
import { ForgeDatabaseService } from '@core/db/forge-database.service';
import type { Food } from '../domain/food.entity';
import { FoodRepository } from '../domain/food.repository';

@Injectable()
export class DexieFoodRepository extends FoodRepository {
  private readonly db = inject(ForgeDatabaseService);

  // La fila tiene la misma forma que la entidad: solo texto y números. Si el alimento no nombra el
  // favorito, queda el guardado: se lee y se escribe en la misma transacción, así un toque de
  // estrella que llega en el medio no se pierde.
  async save(food: Food): Promise<Food> {
    // Cadena de promesas y no `async`: dentro de una transacción de Dexie, como en el resto del proyecto.
    return this.db.transaction('rw', this.db.foods, () =>
      ((food.favorite === undefined ? this.db.foods.get(food.id) : Promise.resolve(undefined)) as Promise<Food | undefined>).then((stored) => {
        const written = stored?.favorite === undefined ? food : { ...food, favorite: stored.favorite };
        return this.db.foods.put(written).then(() => written);
      }),
    );
  }

  async get(id: string): Promise<Food | null> {
    return (await this.db.foods.get(id)) ?? null;
  }

  async findByNameKey(nameKey: string): Promise<Food | null> {
    return (await this.db.foods.where('nameKey').equals(nameKey).first()) ?? null;
  }

  async findByGtin(gtin: string): Promise<Food | null> {
    return (await this.db.foods.where('gtin').equals(gtin).first()) ?? null;
  }

  list(): Promise<Food[]> {
    return this.db.foods.orderBy('nameKey').toArray();
  }

  // La existencia se mira aparte: pedir el valor que ya tiene (doble toque) no es "no existe".
  async setFavorite(id: string, favorite: boolean): Promise<boolean> {
    return this.db.transaction('rw', this.db.foods, () =>
      this.db.foods.get(id).then((stored) =>
        stored === undefined ? false : this.db.foods.put({ ...stored, favorite }).then(() => true),
      ),
    );
  }

  async delete(id: string): Promise<void> {
    await this.db.foods.delete(id);
  }
}
