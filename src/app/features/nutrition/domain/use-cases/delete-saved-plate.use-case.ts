import { Injectable, inject } from '@angular/core';
import { SavedPlateRepository } from '../saved-plate.repository';

@Injectable()
export class DeleteSavedPlateUseCase {
  private readonly repo = inject(SavedPlateRepository);

  /** Borra el plato; las comidas ya registradas con él no cambian. */
  execute(id: string): Promise<void> {
    return this.repo.delete(id);
  }
}
