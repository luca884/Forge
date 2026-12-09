import { Injectable, inject } from '@angular/core';
import type { NutritionSettings } from '../nutrition-settings';
import { NutritionSettingsRepository } from '../nutrition-settings.repository';

@Injectable()
export class GetNutritionSettingsUseCase {
  private readonly repo = inject(NutritionSettingsRepository);

  /** Los ajustes nutricionales, o `null` si todavía no se cargaron. */
  execute(): Promise<NutritionSettings | null> {
    return this.repo.get();
  }
}
