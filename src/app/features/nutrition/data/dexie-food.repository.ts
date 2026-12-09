import { Injectable, inject } from '@angular/core';
import { ForgeDatabaseService } from '@core/db/forge-database.service';
import type { Food } from '../domain/food.entity';
import { FoodRepository } from '../domain/food.repository';

@Injectable()
export class DexieFoodRepository extends FoodRepository {
  private readonly db = inject(ForgeDatabaseService);

  // La fila tiene la misma forma que la entidad: solo texto y números.
  async save(food: Food): Promise<void> {
    await this.db.foods.put(food);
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

  async setFavorite(id: string, favorite: boolean): Promise<boolean> {
    return (await this.db.foods.update(id, { favorite })) > 0;
  }

  async delete(id: string): Promise<void> {
    await this.db.foods.delete(id);
  }
}
