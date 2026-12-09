import { TestBed } from '@angular/core/testing';
import type { NutritionSettings } from '../nutrition-settings';
import { NutritionSettingsRepository } from '../nutrition-settings.repository';
import { LatestWeightSource } from '../daily-targets-weight.source';
import { GetDailyTargetsUseCase } from './get-daily-targets.use-case';
import { GetLatestWeightUseCase } from './get-latest-weight.use-case';
import { GetNutritionSettingsUseCase } from './get-nutrition-settings.use-case';

const TODAY = '2025-06-15';
// Hombre de 30 años, 180 cm, moderado, mantener: reposo 1780 kcal, mantenimiento 2759 kcal con 80 kg.
const settings: NutritionSettings = {
  sex: 'male', birthDate: '1995-03-10', heightCm: 180, activityLevel: 'moderate', goal: 'maintain',
  proteinPerKg: 1.8, updatedAt: 1,
};

function setup(saved: NutritionSettings | null, weightKg: number | null) {
  TestBed.configureTestingModule({
    providers: [
      { provide: NutritionSettingsRepository, useValue: { get: async () => saved } },
      { provide: LatestWeightSource, useValue: { latestWeightKg: async () => weightKg } },
      GetNutritionSettingsUseCase,
      GetLatestWeightUseCase,
      GetDailyTargetsUseCase,
    ],
  });
  return TestBed.inject(GetDailyTargetsUseCase);
}

describe('GetDailyTargetsUseCase', () => {
  it('says not-configured when there are no saved settings, even with a weight', async () => {
    expect(await setup(null, 80).execute(TODAY)).toEqual({ status: 'not-configured' });
  });

  it('says missing-weight when settings exist but no weight was registered', async () => {
    expect(await setup(settings, null).execute(TODAY)).toEqual({ status: 'missing-weight', settings });
  });

  it('returns resting, maintenance, calculated and effective targets (worked example)', async () => {
    const result = await setup(settings, 80).execute(TODAY);

    const calculated = { kcal: 2759, proteinG: 144, carbsG: 373, fatG: 77 };
    expect(result).toEqual({
      status: 'targets', settings, weightKg: 80, restingKcal: 1780, maintenanceKcal: 2759,
      calculated, effective: calculated,
    });
  });

  it('lets saved overrides win in effective while calculated keeps the reference', async () => {
    const result = await setup({ ...settings, kcalOverride: 2500, fatOverrideG: 0 }, 80).execute(TODAY);

    expect(result).toMatchObject({
      status: 'targets',
      calculated: { kcal: 2759, proteinG: 144, carbsG: 373, fatG: 77 },
      effective: { kcal: 2500, proteinG: 144, carbsG: 373, fatG: 0 },
    });
  });

  it('reports invalid-profile with the domain message instead of throwing', async () => {
    const future = { ...settings, birthDate: '2030-01-01' };
    const result = await setup(future, 80).execute(TODAY);

    expect(result).toEqual({
      status: 'invalid-profile', settings: future,
      message: 'Datos no válidos para calcular las metas: la fecha de nacimiento es posterior a hoy',
    });
  });
});
