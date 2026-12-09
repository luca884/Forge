import { Injectable, inject } from '@angular/core';
import { createNutritionSettings, type NutritionSettings, type NutritionSettingsInput } from '../nutrition-settings';
import { NutritionSettingsRepository } from '../nutrition-settings.repository';

/** Lo que carga el usuario: la hora de guardado la pone el caso de uso. */
export type SaveNutritionSettingsInput = Omit<NutritionSettingsInput, 'updatedAt'>;

@Injectable()
export class SaveNutritionSettingsUseCase {
  private readonly repo = inject(NutritionSettingsRepository);

  /** Valida y guarda los ajustes, reemplazando los anteriores. Si no son válidos, no se escribe nada. */
  async execute(input: SaveNutritionSettingsInput): Promise<NutritionSettings> {
    const settings = createNutritionSettings({ ...input, updatedAt: Date.now() });
    await this.repo.save(settings);
    return settings;
  }
}
