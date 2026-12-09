import { Injectable, inject } from '@angular/core';
import { generateUUID } from '@core/shared/utils/uuid';
import { createWaterEntry, type WaterEntry } from '../water-entry.entity';
import { WaterEntryRepository } from '../water-entry.repository';

@Injectable()
export class AddWaterEntryUseCase {
  private readonly repo = inject(WaterEntryRepository);

  /** Valida y guarda un registro nuevo; el id y la hora los pone el caso de uso. */
  async execute(input: { readonly day: string; readonly ml: number }): Promise<WaterEntry> {
    const entry = createWaterEntry({ ...input, id: generateUUID(), createdAt: Date.now() });
    await this.repo.save(entry);
    return entry;
  }
}
