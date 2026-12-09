import { Injectable, inject } from '@angular/core';
import type { DailyTargets } from '../daily-targets';
import { calculateNutritionTargets } from '../targets/calculate-nutrition-targets';
import { InvalidNutritionProfileError } from '../targets/nutrition-targets.model';
import { GetLatestWeightUseCase } from './get-latest-weight.use-case';
import { GetNutritionSettingsUseCase } from './get-nutrition-settings.use-case';

@Injectable()
export class GetDailyTargetsUseCase {
  private readonly getSettings = inject(GetNutritionSettingsUseCase);
  private readonly getWeight = inject(GetLatestWeightUseCase);

  /** Las metas de `today` (AAAA-MM-DD, para la edad) con los ajustes guardados y el último peso. */
  async execute(today: string): Promise<DailyTargets> {
    const settings = await this.getSettings.execute();
    if (settings === null) return { status: 'not-configured' };
    const weightKg = await this.getWeight.execute();
    if (weightKg === null) return { status: 'missing-weight', settings };
    try {
      const result = calculateNutritionTargets({
        ...settings,
        // Con otro objetivo el ritmo no cuenta; el cálculo igual lo pide.
        losePacePct: settings.losePacePct ?? 0.5,
        overrides: {
          kcal: settings.kcalOverride,
          proteinG: settings.proteinOverrideG,
          carbsG: settings.carbsOverrideG,
          fatG: settings.fatOverrideG,
        },
        weightKg,
        today,
      });
      return { status: 'targets', settings, weightKg, ...result };
    } catch (error) {
      if (error instanceof InvalidNutritionProfileError) {
        return { status: 'invalid-profile', settings, message: error.message };
      }
      throw error;
    }
  }
}
