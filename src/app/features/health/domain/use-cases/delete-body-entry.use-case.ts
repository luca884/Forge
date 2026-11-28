import { Injectable, inject } from '@angular/core';
import { BodyEntryRepository } from '../body-entry.repository';

@Injectable()
export class DeleteBodyEntryUseCase {
  private readonly repo = inject(BodyEntryRepository);

  execute(id: string): Promise<void> {
    return this.repo.delete(id);
  }
}
