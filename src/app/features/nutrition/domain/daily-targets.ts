import type { NutritionSettings } from './nutrition-settings';
import type { NutritionTargets } from './targets/nutrition-targets.model';

/**
 * Qué se sabe de las metas de un día. Se distingue por `status`:
 * - `not-configured`: todavía no se guardaron los ajustes (hay que configurarlos).
 * - `missing-weight`: hay ajustes pero ningún peso registrado (hay que registrarlo).
 * - `invalid-profile`: los ajustes guardados no permiten calcular; `message` dice por qué.
 * - `targets`: lista. `effective` es lo que vale hoy (las metas pisadas a mano ya aplicadas) y
 *   `calculated` la referencia sin pisar; ambas en kcal y gramos enteros.
 */
export type DailyTargets =
  | { readonly status: 'not-configured' }
  | { readonly status: 'missing-weight'; readonly settings: NutritionSettings }
  | { readonly status: 'invalid-profile'; readonly settings: NutritionSettings; readonly message: string }
  | {
      readonly status: 'targets';
      readonly settings: NutritionSettings;
      readonly weightKg: number;
      readonly restingKcal: number;
      readonly maintenanceKcal: number;
      readonly calculated: NutritionTargets;
      readonly effective: NutritionTargets;
    };
