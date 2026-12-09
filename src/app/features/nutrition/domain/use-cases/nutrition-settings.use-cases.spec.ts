import { TestBed } from '@angular/core/testing';
import { InvalidNutritionSettingsError, type NutritionSettings } from '../nutrition-settings';
import { NutritionSettingsRepository } from '../nutrition-settings.repository';
import { GetNutritionSettingsUseCase } from './get-nutrition-settings.use-case';
import { SaveNutritionSettingsUseCase } from './save-nutrition-settings.use-case';

const NOW = 1793813400000;
const valid = { sex: 'female', birthDate: '1992-03-09', heightCm: 165, activityLevel: 'light', goal: 'lose', losePacePct: 0.5 } as const;

class MemoryRepository extends NutritionSettingsRepository {
  stored: NutritionSettings | null = null;
  async get(): Promise<NutritionSettings | null> {
    return this.stored;
  }
  async save(settings: NutritionSettings): Promise<void> {
    this.stored = settings;
  }
}

describe('nutrition settings use cases', () => {
  let repo: MemoryRepository;

  beforeEach(() => {
    jest.spyOn(Date, 'now').mockReturnValue(NOW);
    repo = new MemoryRepository();
    TestBed.configureTestingModule({
      providers: [
        { provide: NutritionSettingsRepository, useValue: repo },
        GetNutritionSettingsUseCase,
        SaveNutritionSettingsUseCase,
      ],
    });
  });

  afterEach(() => jest.restoreAllMocks());

  it('get returns null until settings are saved', async () => {
    expect(await TestBed.inject(GetNutritionSettingsUseCase).execute()).toBeNull();
  });

  it('save validates, stamps the time, stores and returns the record; get reads it back', async () => {
    const saved = await TestBed.inject(SaveNutritionSettingsUseCase).execute({ ...valid, kcalOverride: 1800 });
    const expected = { ...valid, proteinPerKg: 1.8, kcalOverride: 1800, updatedAt: NOW };
    expect(saved).toEqual(expected);
    expect(repo.stored).toEqual(expected);
    expect(await TestBed.inject(GetNutritionSettingsUseCase).execute()).toEqual(expected);
  });

  it('saving again replaces the single record, including removing an override', async () => {
    const save = TestBed.inject(SaveNutritionSettingsUseCase);
    await save.execute({ ...valid, kcalOverride: 1800 });
    await save.execute({ ...valid, goal: 'maintain', heightCm: 170 });
    expect(repo.stored).toEqual({ sex: 'female', birthDate: '1992-03-09', heightCm: 170, activityLevel: 'light', goal: 'maintain', proteinPerKg: 1.8, updatedAt: NOW });
  });

  it('rejects invalid input with its Spanish message and leaves the stored settings unchanged', async () => {
    const save = TestBed.inject(SaveNutritionSettingsUseCase);
    const before = await save.execute(valid);
    const attempt = save.execute({ ...valid, heightCm: 20 });
    await expect(attempt).rejects.toBeInstanceOf(InvalidNutritionSettingsError);
    await expect(attempt).rejects.toThrow('Ajustes nutricionales no válidos: la altura debe estar entre 100 y 250 cm');
    expect(repo.stored).toBe(before);
  });
});
