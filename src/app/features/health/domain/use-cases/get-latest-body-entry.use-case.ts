import { Injectable, inject } from '@angular/core';
import type { BodyEntry } from '../body-entry.entity';
import { BodyEntryRepository } from '../body-entry.repository';

@Injectable()
export class GetLatestBodyEntryUseCase {
  private readonly repo = inject(BodyEntryRepository);

  /** El registro del día más reciente, o null si todavía no hay ninguno. */
  execute(): Promise<BodyEntry | null> {
    return this.repo.latest();
  }
}
