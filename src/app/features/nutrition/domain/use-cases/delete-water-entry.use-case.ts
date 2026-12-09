import { Injectable, inject } from '@angular/core';
import { WaterEntryRepository } from '../water-entry.repository';

@Injectable()
export class DeleteWaterEntryUseCase {
  private readonly repo = inject(WaterEntryRepository);

  execute(id: string): Promise<void> {
    return this.repo.delete(id);
  }
}
