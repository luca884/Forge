import { TestBed } from '@angular/core/testing';
import { ForgeDatabaseService } from '@core/db/forge-database.service';
import { DexieBodyEntryRepository } from '@features/health/data/dexie-body-entry.repository';
import { BodyEntryRepository } from '@features/health/domain/body-entry.repository';
import { createBodyEntry } from '@features/health/domain/body-entry.entity';
import { ListBodyEntriesUseCase } from '@features/health/domain/use-cases/list-body-entries.use-case';
import { HealthLatestWeightSource } from './health-latest-weight.source';

const entry = (id: string, weightKg: number | null, waistCm: number | null = null) =>
  createBodyEntry({
    id, weightKg, waistCm, hipCm: null, chestCm: null, armCm: null, thighCm: null, calfCm: null, updatedAt: 1,
  });

describe('HealthLatestWeightSource', () => {
  let source: HealthLatestWeightSource;
  let repo: BodyEntryRepository;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: BodyEntryRepository, useClass: DexieBodyEntryRepository },
        ListBodyEntriesUseCase,
        HealthLatestWeightSource,
      ],
    });
    await TestBed.inject(ForgeDatabaseService).open();
    source = TestBed.inject(HealthLatestWeightSource);
    repo = TestBed.inject(BodyEntryRepository);
  });

  afterEach(async () => {
    const db = TestBed.inject(ForgeDatabaseService);
    db.close();
    await db.delete();
  });

  it('is null when nothing was registered', async () => {
    expect(await source.latestWeightKg()).toBeNull();
  });

  it('returns the weight of the most recent day that has one, skipping later days with only measurements', async () => {
    await repo.save(entry('2025-06-01', 81.5));
    await repo.save(entry('2025-06-10', 80));
    await repo.save(entry('2025-06-12', null, 90));

    expect(await source.latestWeightKg()).toBe(80);
  });

  it('is null when no day has a weight', async () => {
    await repo.save(entry('2025-06-12', null, 90));

    expect(await source.latestWeightKg()).toBeNull();
  });
});
