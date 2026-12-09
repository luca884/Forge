import type { NutritionSettings } from './nutrition-settings';

export abstract class NutritionSettingsRepository {
  /** Los ajustes guardados, o `null` si todavía no se cargaron. */
  abstract get(): Promise<NutritionSettings | null>;
  /** Guarda los ajustes; reemplaza el registro entero, sin conservar nada de los anteriores. */
  abstract save(settings: NutritionSettings): Promise<void>;
}
