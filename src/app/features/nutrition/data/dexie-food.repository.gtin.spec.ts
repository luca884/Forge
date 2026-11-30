/**
 * La búsqueda por código de barras contra una base real (fake-indexeddb, registrado en setup-jest.ts):
 * el catálogo local tiene que resolver un código a un solo alimento, y los alimentos sin código no
 * pueden chocar entre ellos.
 */
import { TestBed } from '@angular/core/testing';
import { ForgeDatabaseService } from '@core/db/forge-database.service';
import type { Food } from '../domain/food.entity';
import { FoodRepository } from '../domain/food.repository';
import { DexieFoodRepository } from './dexie-food.repository';

const food = (id: string, name: string, change: Partial<Food> = {}): Food => ({
  id,
  name,
  nameKey: name.toLowerCase(),
  kcalPer100g: 100,
  proteinPer100g: 10,
  carbsPer100g: 10,
  fatPer100g: 1,
  updatedAt: 5,
  ...change,
});

describe('DexieFoodRepository and the barcode', () => {
  let db: ForgeDatabaseService;
  let foods: FoodRepository;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [ForgeDatabaseService, { provide: FoodRepository, useClass: DexieFoodRepository }],
    });
    db = TestBed.inject(ForgeDatabaseService);
    foods = TestBed.inject(FoodRepository);
    await db.open();
  });

  afterEach(async () => {
    db.close();
    await db.delete();
  });

  it('finds a food by its barcode and returns null when nobody has it', async () => {
    await foods.save(food('f1', 'galletitas', { gtin: '4006381333931', servingGrams: 30, servingLabel: '2 galletitas' }));
    expect(await foods.findByGtin('4006381333931')).toEqual(
      food('f1', 'galletitas', { gtin: '4006381333931', servingGrams: 30, servingLabel: '2 galletitas' }),
    );
    expect(await foods.findByGtin('036000291452')).toBeNull();
  });

  it('stores the barcode as text, leading zero included', async () => {
    await foods.save(food('f1', 'gaseosa', { gtin: '036000291452' }));
    expect((await foods.get('f1'))?.gtin).toBe('036000291452');
  });

  it('keeps foods without a barcode side by side: absence is not a duplicate', async () => {
    await foods.save(food('f1', 'arroz'));
    await foods.save(food('f2', 'pollo'));
    expect((await foods.list()).map((row) => row.id)).toEqual(['f1', 'f2']);
    expect((await foods.get('f1'))?.gtin).toBeUndefined();
  });

  it('refuses a second food with the same barcode and keeps the first', async () => {
    await foods.save(food('f1', 'galletitas', { gtin: '4006381333931' }));
    await expect(foods.save(food('f2', 'otra marca', { gtin: '4006381333931' }))).rejects.toBeTruthy();
    expect(await foods.list()).toEqual([food('f1', 'galletitas', { gtin: '4006381333931' })]);
  });

  it('keeps the barcode in the same row when the food is saved again', async () => {
    await foods.save(food('f1', 'galletitas', { gtin: '4006381333931' }));
    await foods.save(food('f1', 'galletitas', { gtin: '4006381333931', kcalPer100g: 480, updatedAt: 9 }));
    expect(await db.table('foods').toArray()).toEqual([food('f1', 'galletitas', { gtin: '4006381333931', kcalPer100g: 480, updatedAt: 9 })]);
  });
});
