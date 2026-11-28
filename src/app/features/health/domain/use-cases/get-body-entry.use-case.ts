import { Injectable, inject } from '@angular/core';
import type { BodyEntry } from '../body-entry.entity';
import { BodyEntryRepository } from '../body-entry.repository';

@Injectable()
export class GetBodyEntryUseCase {
  private readonly repo = inject(BodyEntryRepository);

  /** El registro del día local `id` (AAAA-MM-DD), o null si ese día no tiene. */
  execute(id: string): Promise<BodyEntry | null> {
    return this.repo.get(id);
  }
}
