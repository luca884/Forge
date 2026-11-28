import { Injectable, inject } from '@angular/core';
import type { BodyEntry } from '../body-entry.entity';
import { BodyEntryRepository } from '../body-entry.repository';

@Injectable()
export class ListBodyEntriesUseCase {
  private readonly repo = inject(BodyEntryRepository);

  /** Registros entre `fromId` y `toId` (días AAAA-MM-DD, incluidos), del más viejo al más nuevo. */
  execute(fromId: string, toId: string): Promise<BodyEntry[]> {
    return this.repo.listRange(fromId, toId);
  }
}
