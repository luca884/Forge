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
   * el día original: si cambió, el registro se mueve y el día viejo queda vacío. El viejo se borra
   * después de guardar el nuevo, así una falla nunca pierde el registro.
   */
  async execute(input: BodyEntryInput, previousId?: string): Promise<BodyEntry> {
    const entry = createBodyEntry({ ...input, updatedAt: Date.now() });
    await this.repo.save(entry);
    if (previousId !== undefined && previousId !== entry.id) {
      await this.repo.delete(previousId);
    }
    return entry;
  }
}
