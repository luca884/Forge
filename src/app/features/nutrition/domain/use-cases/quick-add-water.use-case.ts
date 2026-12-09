import { Injectable, inject } from '@angular/core';
import type { QuickAddResult } from '../quick/quick-add-result';
import { AddWaterEntryUseCase } from './add-water-entry.use-case';

/** Un vaso. */
export const QUICK_WATER_ML = 250;

@Injectable()
export class QuickAddWaterUseCase {
  private readonly addWater = inject(AddWaterEntryUseCase);

  async execute({ day }: { readonly day: string }): Promise<QuickAddResult> {
    const entry = await this.addWater.execute({ day, ml: QUICK_WATER_ML });
    return { kind: 'water', entryId: entry.id };
  }
}
