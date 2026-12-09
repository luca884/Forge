import { Injectable, inject } from '@angular/core';
import { totalWaterMl, type WaterEntry } from '../water-entry.entity';
import { WaterEntryRepository } from '../water-entry.repository';

@Injectable()
export class ListWaterEntriesUseCase {
  private readonly repo = inject(WaterEntryRepository);

  /** Los registros del día (AAAA-MM-DD) y los ml que suman. */
  async execute(day: string): Promise<{ entries: WaterEntry[]; totalMl: number }> {
    const entries = await this.repo.listByDay(day);
    return { entries, totalMl: totalWaterMl(entries) };
  }
}
