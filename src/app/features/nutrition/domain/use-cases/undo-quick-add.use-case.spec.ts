import { TestBed } from '@angular/core/testing';
import { ForgeDatabaseService } from '@core/db/forge-database.service';
import { DexieMealEntryRepository } from '../../data/dexie-meal-entry.repository';
import { DexieWaterEntryRepository } from '../../data/dexie-water-entry.repository';
import type { MealEntry } from '../meal-entry.entity';
import { MealEntryRepository } from '../meal-entry.repository';
import { WaterEntryRepository } from '../water-entry.repository';
import { UndoQuickAddUseCase } from './undo-quick-add.use-case';

const entry = (id: string): MealEntry => ({
  id, day: '2026-11-28', meal: 'lunch', foodId: 'f1', foodName: 'Arroz', grams: 100, kcalPer100g: 130, proteinPer100g: 2.7, carbsPer100g: 28, fatPer100g: 0.3, updatedAt: 5,
});
const water = (id: string) => ({ id, day: '2026-11-28', ml: 250, createdAt: 5 });
const ids = async (table: 'mealEntries' | 'waterEntries', db: ForgeDatabaseService) => (await db.table(table).toArray()).map(({ id }) => id).sort();

describe('UndoQuickAddUseCase', () => {
  let db: ForgeDatabaseService;
  let undo: UndoQuickAddUseCase;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        ForgeDatabaseService, UndoQuickAddUseCase,
        { provide: MealEntryRepository, useClass: DexieMealEntryRepository },
        { provide: WaterEntryRepository, useClass: DexieWaterEntryRepository },
      ],
    });
    db = TestBed.inject(ForgeDatabaseService);
    undo = TestBed.inject(UndoQuickAddUseCase);
    await db.open();
    await db.mealEntries.bulkPut([entry('a'), entry('b'), entry('keep')]);
    await db.waterEntries.bulkPut([water('w1'), water('w2')]);
  });

  afterEach(async () => {
    db.close();
    await db.delete();
  });

  it('deletes exactly the meal entries it created and nothing else', async () => {
    await undo.execute({ kind: 'meals', entryIds: ['a', 'b'] });
    expect(await ids('mealEntries', db)).toEqual(['keep']);
    expect(await ids('waterEntries', db)).toEqual(['w1', 'w2']);
  });

  it('deletes exactly the water entry it created and nothing else', async () => {
    await undo.execute({ kind: 'water', entryId: 'w1' });
    expect(await ids('waterEntries', db)).toEqual(['w2']);
    expect(await ids('mealEntries', db)).toEqual(['a', 'b', 'keep']);
  });

  it('is idempotent: undoing twice, or after the entries are gone, changes nothing more', async () => {
    await undo.execute({ kind: 'meals', entryIds: ['a', 'gone'] });
    await undo.execute({ kind: 'meals', entryIds: ['a', 'gone'] });
    await undo.execute({ kind: 'water', entryId: 'gone' });
    expect(await ids('mealEntries', db)).toEqual(['b', 'keep']);
    expect(await ids('waterEntries', db)).toEqual(['w1', 'w2']);
  });
});
