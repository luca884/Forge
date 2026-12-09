import { TestBed } from '@angular/core/testing';
import { ForgeDatabaseService } from '@core/db/forge-database.service';
import type { Food } from '../domain/food.entity';
import { FoodRepository } from '../domain/food.repository';
import type { SavedPlate } from '../domain/saved-plate.entity';
import { SavedPlateRepository } from '../domain/saved-plate.repository';
import { DexieFoodRepository } from './dexie-food.repository';
import { DexieSavedPlateRepository } from './dexie-saved-plate.repository';

const food: Food = { id: 'f1', name: 'Arroz', nameKey: 'arroz', kcalPer100g: 130, proteinPer100g: 2.7, carbsPer100g: 28, fatPer100g: 0.3, gtin: '7790040000001', servingGrams: 30, updatedAt: 5 };
const plate: SavedPlate = { id: 'p1', name: 'Fideos', nameKey: 'fideos', items: [{ foodId: 'f1', grams: 150 }], updatedAt: 5 };

describe('Dexie favorite flag', () => {
  let db: ForgeDatabaseService;
  let foods: FoodRepository;
  let plates: SavedPlateRepository;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        ForgeDatabaseService,
        { provide: FoodRepository, useClass: DexieFoodRepository },
        { provide: SavedPlateRepository, useClass: DexieSavedPlateRepository },
      ],
    });
    db = TestBed.inject(ForgeDatabaseService);
    foods = TestBed.inject(FoodRepository);
    plates = TestBed.inject(SavedPlateRepository);
    await db.open();
  });

  afterEach(async () => {
    db.close();
    await db.delete();
  });

  it('sets and clears the flag of a food without touching its other fields', async () => {
    await foods.save(food);
    expect(await foods.setFavorite('f1', true)).toBe(true);
    expect(await foods.get('f1')).toEqual({ ...food, favorite: true });
    expect(await foods.setFavorite('f1', false)).toBe(true);
    expect(await foods.get('f1')).toEqual({ ...food, favorite: false });
  });

  it('reports a missing food and writes nothing', async () => {
    expect(await foods.setFavorite('nope', true)).toBe(false);
    expect(await db.foods.count()).toBe(0);
  });

  it('sets and clears the flag of a plate without touching its other fields', async () => {
    await plates.save(plate);
    expect(await plates.setFavorite('p1', true)).toBe(true);
    expect(await plates.get('p1')).toEqual({ ...plate, favorite: true });
    expect(await plates.setFavorite('p1', false)).toBe(true);
    expect(await plates.get('p1')).toEqual({ ...plate, favorite: false });
  });

  it('reports a missing plate and writes nothing', async () => {
    expect(await plates.setFavorite('nope', true)).toBe(false);
    expect(await db.savedPlates.count()).toBe(0);
  });

  it('rows saved without the flag read back as they were, not rewritten', async () => {
    await foods.save(food);
    await plates.save(plate);
    expect(await foods.get('f1')).toEqual(food);
    expect('favorite' in (await foods.get('f1'))!).toBe(false);
    expect('favorite' in (await plates.get('p1'))!).toBe(false);
  });
});
