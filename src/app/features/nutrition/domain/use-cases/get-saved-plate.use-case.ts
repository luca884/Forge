import { Injectable, inject } from '@angular/core';
import type { SavedPlate } from '../saved-plate.entity';
import { SavedPlateRepository } from '../saved-plate.repository';

@Injectable()
export class GetSavedPlateUseCase {
  private readonly repo = inject(SavedPlateRepository);

  /** El plato con ese id, o null si no existe. */
  execute(id: string): Promise<SavedPlate | null> {
    return this.repo.get(id);
  }
}
