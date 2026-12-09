import { Injectable, inject } from '@angular/core';
import { ForgeDatabaseService } from '@core/db/forge-database.service';
import type { NutritionSettings } from '../domain/nutrition-settings';
import { NUTRITION_SETTINGS_ID } from '../domain/nutrition-settings-validation';
import { NutritionSettingsRepository } from '../domain/nutrition-settings.repository';

@Injectable()
export class DexieNutritionSettingsRepository extends NutritionSettingsRepository {
  private readonly db = inject(ForgeDatabaseService);

  async get(): Promise<NutritionSettings | null> {
    const row = await this.db.nutritionSettings.get(NUTRITION_SETTINGS_ID);
    if (row === undefined) return null;
    const { id: _id, ...settings } = row;
    return settings;
  }

  async save(settings: NutritionSettings): Promise<void> {
    await this.db.nutritionSettings.put({ id: NUTRITION_SETTINGS_ID, ...settings });
  }
}
