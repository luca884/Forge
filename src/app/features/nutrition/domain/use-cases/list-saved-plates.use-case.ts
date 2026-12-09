import { Injectable, inject } from '@angular/core';
import type { SavedPlate } from '../saved-plate.entity';
import { SavedPlateRepository } from '../saved-plate.repository';

@Injectable()
export class ListSavedPlatesUseCase {
  private readonly repo = inject(SavedPlateRepository);

  /** Todos los platos guardados, ordenados por nombre. */
  execute(): Promise<SavedPlate[]> {
    return this.repo.list();
  }
}
