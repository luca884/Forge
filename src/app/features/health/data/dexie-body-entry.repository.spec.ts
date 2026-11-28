import { TestBed } from '@angular/core/testing';
import { ForgeDatabaseService } from '@core/db/forge-database.service';
import type { BodyEntry } from '../domain/body-entry.entity';
import { BodyEntryRepository } from '../domain/body-entry.repository';
import { DexieBodyEntryRepository } from './dexie-body-entry.repository';

const entry = (id: string, change: Partial<BodyEntry> = {}): BodyEntry => ({
  id,
  weightKg: 82,
  waistCm: 84,
  hipCm: null,
  chestCm: null,
  armCm: null,
  thighCm: null,
  calfCm: null,
  updatedAt: 5,
  ...change,
});

describe('DexieBodyEntryRepository', () => {
  let db: ForgeDatabaseService;
  let repo: BodyEntryRepository;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [ForgeDatabaseService, { provide: BodyEntryRepository, useClass: DexieBodyEntryRepository }],
    });
    db = TestBed.inject(ForgeDatabaseService);
    repo = TestBed.inject(BodyEntryRepository);
    await db.open();
  });

  afterEach(async () => {
    db.close();
    await db.delete();
  });

  it('stores entries keyed by day and lists an inclusive range oldest first', async () => {
    for (const id of ['2026-11-28', '2026-11-26', '2026-11-27', '2026-11-20']) await repo.save(entry(id));
    const found = await repo.listRange('2026-11-26', '2026-11-28');
    expect(found.map((e) => e.id)).toEqual(['2026-11-26', '2026-11-27', '2026-11-28']);
    expect(found[0]).toEqual(entry('2026-11-26'));
  });

  it('replaces the whole entry of a day that already exists', async () => {
    await repo.save(entry('2026-11-28'));
    await repo.save(entry('2026-11-28', { weightKg: 81, waistCm: null, updatedAt: 9 }));
    expect(await db.table('bodyEntries').toArray()).toEqual([entry('2026-11-28', { weightKg: 81, waistCm: null, updatedAt: 9 })]);
  });

  it('gets one day, or null when that day has no entry', async () => {
    await repo.save(entry('2026-11-28'));
    expect(await repo.get('2026-11-28')).toEqual(entry('2026-11-28'));
    expect(await repo.get('2026-11-27')).toBeNull();
  });

  it('returns the most recent entry, or null when there is none', async () => {
    expect(await repo.latest()).toBeNull();
    for (const id of ['2026-11-20', '2026-11-28', '2026-11-26']) await repo.save(entry(id));
    expect((await repo.latest())?.id).toBe('2026-11-28');
  });

  it('moves an entry to another day: the new day is stored and the old one is gone', async () => {
    await repo.save(entry('2026-11-27'));
    await repo.save(entry('2026-11-28'));
    await repo.move(entry('2026-11-25', { weightKg: 80 }), '2026-11-28');
    expect(await db.table('bodyEntries').toArray()).toEqual([entry('2026-11-25', { weightKg: 80 }), entry('2026-11-27')]);
  });

  it('moving onto a day that has an entry replaces it', async () => {
    await repo.save(entry('2026-11-27'));
    await repo.save(entry('2026-11-28'));
    await repo.move(entry('2026-11-27', { weightKg: 79 }), '2026-11-28');
    expect(await db.table('bodyEntries').toArray()).toEqual([entry('2026-11-27', { weightKg: 79 })]);
  });

  it('a move that cannot delete the old day saves nothing', async () => {
    await repo.save(entry('2026-11-28'));
    jest.spyOn(db.bodyEntries, 'delete').mockRejectedValue(new Error('disco lleno'));
    await expect(repo.move(entry('2026-11-25'), '2026-11-28')).rejects.toThrow('disco lleno');
    jest.restoreAllMocks();
    expect(await db.table('bodyEntries').toArray()).toEqual([entry('2026-11-28')]);
  });

  it('deletes one day and leaves the others', async () => {
    await repo.save(entry('2026-11-27'));
    await repo.save(entry('2026-11-28'));
    await repo.delete('2026-11-28');
    expect((await db.table('bodyEntries').toArray()).map((e) => e.id)).toEqual(['2026-11-27']);
  });
});
