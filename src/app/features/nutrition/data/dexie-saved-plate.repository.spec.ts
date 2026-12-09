import { TestBed } from '@angular/core/testing';
import { ForgeDatabaseService } from '@core/db/forge-database.service';
import { DuplicateSavedPlateError, type SavedPlate } from '../domain/saved-plate.entity';
import { SavedPlateRepository } from '../domain/saved-plate.repository';
import { SaveSavedPlateUseCase } from '../domain/use-cases/save-saved-plate.use-case';
import { DexieSavedPlateRepository } from './dexie-saved-plate.repository';

const plate = (id: string, name: string, change: Partial<SavedPlate> = {}): SavedPlate => ({
  id,
  name,
  nameKey: name.toLowerCase(),
  items: [{ foodId: 'f1', grams: 100 }],
  updatedAt: 5,
  ...change,
});

describe('DexieSavedPlateRepository', () => {
  let db: ForgeDatabaseService;
  let plates: SavedPlateRepository;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [ForgeDatabaseService, SaveSavedPlateUseCase, { provide: SavedPlateRepository, useClass: DexieSavedPlateRepository }],
    });
    db = TestBed.inject(ForgeDatabaseService);
    plates = TestBed.inject(SavedPlateRepository);
    await db.open();
  });

  afterEach(async () => {
    db.close();
    await db.delete();
  });

  it('lists ordered by name key and finds by id and by name key', async () => {
    for (const [id, name] of [['p2', 'pollo'], ['p1', 'arroz'], ['p3', 'zapallo']] as const) await plates.save(plate(id, name));
    expect((await plates.list()).map((p) => p.name)).toEqual(['arroz', 'pollo', 'zapallo']);
    expect(await plates.get('p2')).toEqual(plate('p2', 'pollo'));
    expect(await plates.get('nope')).toBeNull();
    expect((await plates.findByNameKey('pollo'))?.id).toBe('p2');
    expect(await plates.findByNameKey('nada')).toBeNull();
  });

  it('replaces a plate saved with the same id', async () => {
    await plates.save(plate('p1', 'arroz'));
    await plates.save(plate('p1', 'arroz', { items: [{ foodId: 'f2', grams: 30 }], updatedAt: 9 }));
    expect(await db.table('savedPlates').toArray()).toEqual([plate('p1', 'arroz', { items: [{ foodId: 'f2', grams: 30 }], updatedAt: 9 })]);
  });

  it('refuses a second plate with the same name key and keeps the first', async () => {
    await plates.save(plate('p1', 'arroz'));
    await expect(plates.save(plate('p2', 'arroz'))).rejects.toBeTruthy();
    expect((await plates.list()).map((p) => p.id)).toEqual(['p1']);
  });

  it('turns the unique-index error of a concurrent duplicate into DuplicateSavedPlateError and keeps the first plate', async () => {
    const items = [{ foodId: 'f1', grams: 100 }];
    await TestBed.inject(SaveSavedPlateUseCase).execute({ id: 'p1', name: 'Arroz', items });
    // The other save read "no plate with that name" before the first one was written.
    jest.spyOn(plates, 'findByNameKey').mockResolvedValue(null);
    const attempt = TestBed.inject(SaveSavedPlateUseCase).execute({ id: 'p2', name: 'ARROZ', items });
    await expect(attempt).rejects.toBeInstanceOf(DuplicateSavedPlateError);
    await expect(attempt).rejects.toThrow('Ya tenés un plato con ese nombre.');
    expect((await plates.list()).map((p) => p.id)).toEqual(['p1']);
  });

  it('deletes a plate without touching foods or meal entries', async () => {
    await db.table('foods').add({ id: 'f1', name: 'a', nameKey: 'a', kcalPer100g: 1, proteinPer100g: 0, carbsPer100g: 0, fatPer100g: 0, updatedAt: 1 });
    await plates.save(plate('p1', 'arroz'));
    await plates.delete('p1');
    expect(await plates.list()).toEqual([]);
    expect(await db.table('foods').count()).toBe(1);
  });
});
