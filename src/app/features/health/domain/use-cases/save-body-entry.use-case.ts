import { Injectable, inject } from '@angular/core';
import { createBodyEntry, type BodyEntry } from '../body-entry.entity';
import { BodyEntryRepository } from '../body-entry.repository';

/** Lo que carga el usuario; la fecha de actualización la pone el caso de uso. */
export type BodyEntryInput = Omit<BodyEntry, 'updatedAt'>;

@Injectable()
export class SaveBodyEntryUseCase {
  private readonly repo = inject(BodyEntryRepository);

  /**
   * Valida y guarda el registro del día, reemplazando el que ya hubiera. Al editar, `previousId` es
   * el día original: si cambió, el registro se mueve en un solo paso y el día viejo queda vacío.
   */
  async execute(input: BodyEntryInput, previousId?: string): Promise<BodyEntry> {
    const entry = createBodyEntry({ ...input, updatedAt: Date.now() });
    if (previousId !== undefined && previousId !== entry.id) {
      await this.repo.move(entry, previousId);
    } else {
      await this.repo.save(entry);
    }
    return entry;
  }
}
