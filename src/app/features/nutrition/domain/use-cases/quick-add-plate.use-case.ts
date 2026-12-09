import { Injectable, inject } from '@angular/core';
import type { Meal } from '../meal-entry.entity';
import type { QuickAddResult } from '../quick/quick-add-result';
import { LogPlateUseCase } from './log-plate.use-case';

@Injectable()
export class QuickAddPlateUseCase {
  private readonly logPlate = inject(LogPlateUseCase);

  /** Agrega el plato tal como está guardado (×1); se escribe todo junto o nada. */
  async execute({ plateId, day, meal }: { readonly plateId: string; readonly day: string; readonly meal: Meal }): Promise<QuickAddResult> {
    const entries = await this.logPlate.execute({ plateId, day, meal, factor: 1 });
    return { kind: 'meals', entryIds: entries.map(({ id }) => id) };
  }
}
