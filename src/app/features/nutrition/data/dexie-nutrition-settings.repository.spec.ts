import { TestBed } from '@angular/core/testing';
import { ForgeDatabaseService } from '@core/db/forge-database.service';
import type { NutritionSettings } from '../domain/nutrition-settings';
import { NutritionSettingsRepository } from '../domain/nutrition-settings.repository';
import { DexieNutritionSettingsRepository } from './dexie-nutrition-settings.repository';

const settings = (change: Partial<NutritionSettings> = {}): NutritionSettings => ({
  sex: 'male',
  birthDate: '1990-05-17',
  heightCm: 178,
  activityLevel: 'high',
  goal: 'lose',
  losePacePct: 1,
  proteinPerKg: 2,
  kcalOverride: 2200,
  updatedAt: 5,
  ...change,
});

describe('DexieNutritionSettingsRepository', () => {
  let db: ForgeDatabaseService;
  let repo: NutritionSettingsRepository;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [ForgeDatabaseService, { provide: NutritionSettingsRepository, useClass: DexieNutritionSettingsRepository }],
    });
    db = TestBed.inject(ForgeDatabaseService);
    repo = TestBed.inject(NutritionSettingsRepository);
    await db.open();
  });

  afterEach(async () => {
    db.close();
    await db.delete();
  });

  it('get returns null when nothing was saved', async () => {
    expect(await repo.get()).toBeNull();
  });

  it('saves a single record and reads it back exactly', async () => {
    await repo.save(settings());
    expect(await repo.get()).toEqual(settings());
    expect(await db.table('nutritionSettings').toArray()).toEqual([{ id: 'me', ...settings() }]);
  });

  it('saving again replaces the record entirely: a dropped override does not linger', async () => {
    await repo.save(settings());
    const next: NutritionSettings = { sex: 'female', birthDate: '1992-03-09', heightCm: 165, activityLevel: 'light', goal: 'maintain', proteinPerKg: 1.8, updatedAt: 9 };
    await repo.save(next);
    expect(await repo.get()).toEqual(next);
    expect(await db.table('nutritionSettings').count()).toBe(1);
  });
});
