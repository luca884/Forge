import { TestBed } from '@angular/core/testing';
import { ForgeDatabaseService } from '@core/db/forge-database.service';
import type { WaterEntry } from '../domain/water-entry.entity';
import { WaterEntryRepository } from '../domain/water-entry.repository';
import { DexieWaterEntryRepository } from './dexie-water-entry.repository';

const entry = (id: string, day: string, createdAt: number, ml = 250): WaterEntry => ({ id, day, ml, createdAt });

describe('DexieWaterEntryRepository', () => {
  let db: ForgeDatabaseService;
  let water: WaterEntryRepository;

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [ForgeDatabaseService, { provide: WaterEntryRepository, useClass: DexieWaterEntryRepository }] });
    db = TestBed.inject(ForgeDatabaseService);
    water = TestBed.inject(WaterEntryRepository);
    await db.open();
  });

  afterEach(async () => {
    db.close();
    await db.delete();
  });

  it('lists only the given day, by creation time', async () => {
    await water.save(entry('w2', '2026-11-28', 20));
    await water.save(entry('w1', '2026-11-28', 10));
    await water.save(entry('w3', '2026-11-29', 5));
    expect(await water.listByDay('2026-11-28')).toEqual([entry('w1', '2026-11-28', 10), entry('w2', '2026-11-28', 20)]);
    expect(await water.listByDay('2026-11-30')).toEqual([]);
  });

  it('deletes one entry and leaves the others; deleting an unknown id changes nothing', async () => {
    await water.save(entry('w1', '2026-11-28', 10));
    await water.save(entry('w2', '2026-11-28', 20));
    await water.delete('w1');
    await water.delete('nope');
    expect(await water.listByDay('2026-11-28')).toEqual([entry('w2', '2026-11-28', 20)]);
  });
});
