import { TestBed } from '@angular/core/testing';
import { ForgeDatabaseService } from '@core/db/forge-database.service';
import type { Food } from '../domain/food.entity';
import { FoodRepository } from '../domain/food.repository';
import type { SavedPlate } from '../domain/saved-plate.entity';
import { SavedPlateRepository } from '../domain/saved-plate.repository';
import { DexieFoodRepository } from './dexie-food.repository';
import { DexieSavedPlateRepository } from './dexie-saved-plate.repository';
import { SaveFoodUseCase } from '../domain/use-cases/save-food.use-case';
import { SaveSavedPlateUseCase } from '../domain/use-cases/save-saved-plate.use-case';

jest.mock('@core/shared/utils/uuid', () => ({ generateUUID: () => 'new-id' }));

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
        SaveFoodUseCase,
        SaveSavedPlateUseCase,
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

  it('a second tap that asks for the value already stored still finds the food and the plate', async () => {
    await foods.save(food);
    await plates.save(plate);
    expect(await foods.setFavorite('f1', true)).toBe(true);
    expect(await foods.setFavorite('f1', true)).toBe(true);
    expect(await plates.setFavorite('p1', false)).toBe(true);
    expect(await plates.setFavorite('p1', false)).toBe(true);
    expect((await foods.get('f1'))?.favorite).toBe(true);
    expect((await plates.get('p1'))?.favorite).toBe(false);
  });

  it('saving a food or plate that omits the flag keeps the stored one; naming it replaces it', async () => {
    await foods.save({ ...food, favorite: true });
    await plates.save({ ...plate, favorite: true });
    await foods.save({ ...food, name: 'Arroz yamaní', nameKey: 'arroz yamani' });
    await plates.save({ ...plate, name: 'Fideos con pollo', nameKey: 'fideos con pollo' });
    expect((await foods.get('f1'))?.favorite).toBe(true);
    expect((await plates.get('p1'))?.favorite).toBe(true);
    await foods.save({ ...food, favorite: false });
    await plates.save({ ...plate, favorite: false });
    expect((await foods.get('f1'))?.favorite).toBe(false);
    expect((await plates.get('p1'))?.favorite).toBe(false);
  });

  it('a toggle that lands between the read and the write of a save is not lost', async () => {
    await foods.save(food);
    await plates.save(plate);
    const getFood = foods.get.bind(foods);
    const findPlate = plates.findByNameKey.bind(plates);
    jest.spyOn(foods, 'get').mockImplementation(async (id) => {
      const row = await getFood(id);
      await foods.setFavorite(id, true);
      return row;
    });
    // El guardado del plato ya no lee el favorito: el toque llega en la última lectura antes de escribir.
    jest.spyOn(plates, 'findByNameKey').mockImplementation(async (key) => {
      const row = await findPlate(key);
      await plates.setFavorite('p1', true);
      return row;
    });
    await TestBed.inject(SaveFoodUseCase).execute({ id: 'f1', name: 'Arroz', kcalPer100g: 130, proteinPer100g: 2.7, carbsPer100g: 28, fatPer100g: 0.3 });
    await TestBed.inject(SaveSavedPlateUseCase).execute({ id: 'p1', name: 'Fideos', items: [{ foodId: 'f1', grams: 200 }] });
    expect((await db.foods.get('f1'))?.favorite).toBe(true);
    expect((await db.savedPlates.get('p1'))?.favorite).toBe(true);
  });

  it('save returns the entity actually written, including the favorite it preserved', async () => {
    await foods.save({ ...food, favorite: true });
    await plates.save({ ...plate, favorite: true });
    const renamedFood = { ...food, name: 'Arroz yamaní', nameKey: 'arroz yamani' };
    const renamedPlate = { ...plate, name: 'Fideos con pollo', nameKey: 'fideos con pollo' };
    expect(await foods.save(renamedFood)).toEqual({ ...renamedFood, favorite: true });
    expect(await plates.save(renamedPlate)).toEqual({ ...renamedPlate, favorite: true });
    expect(await foods.save({ ...renamedFood, favorite: false })).toEqual({ ...renamedFood, favorite: false });
    expect(await plates.save({ ...renamedPlate, favorite: false })).toEqual({ ...renamedPlate, favorite: false });
    expect(await foods.save({ ...food, id: 'f2', name: 'Pan', nameKey: 'pan', gtin: undefined })).not.toHaveProperty('favorite');
  });

  it('the save use cases return what was written, so editing without the flag still shows the stored favorite', async () => {
    await foods.save({ ...food, favorite: true });
    await plates.save({ ...plate, favorite: true });
    const savedFood = await TestBed.inject(SaveFoodUseCase).execute({ id: 'f1', name: 'Arroz', kcalPer100g: 140, proteinPer100g: 2.7, carbsPer100g: 28, fatPer100g: 0.3 });
    const savedPlate = await TestBed.inject(SaveSavedPlateUseCase).execute({ id: 'p1', name: 'Fideos', items: [{ foodId: 'f1', grams: 200 }] });
    expect(savedFood).toEqual(await foods.get('f1'));
    expect(savedFood.favorite).toBe(true);
    expect(savedPlate).toEqual(await plates.get('p1'));
    expect(savedPlate.favorite).toBe(true);
  });
});
