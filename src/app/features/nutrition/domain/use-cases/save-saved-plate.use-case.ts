import { Injectable, inject } from '@angular/core';
import { generateUUID } from '@core/shared/utils/uuid';
import { DuplicateSavedPlateError, createSavedPlate, savedPlateNameKey, type SavedPlate, type SavedPlateInput } from '../saved-plate.entity';
import { SavedPlateRepository } from '../saved-plate.repository';

/** Lo que carga el usuario: sin `id` es un plato nuevo; la hora de guardado la pone el caso de uso. */
export type SaveSavedPlateInput = Omit<SavedPlateInput, 'id' | 'updatedAt'> & { readonly id?: string };

@Injectable()
export class SaveSavedPlateUseCase {
  private readonly repo = inject(SavedPlateRepository);

  /** Valida y guarda el plato. Dos platos no pueden tener el mismo nombre (sin mayúsculas ni tildes). */
  async execute(input: SaveSavedPlateInput): Promise<SavedPlate> {
    // El favorito solo cambia cuando el pedido lo nombra: si no, el repositorio conserva el guardado
    // al escribir (el plato devuelto puede no traerlo).
    const plate = createSavedPlate({
      ...input,
      id: input.id ?? generateUUID(),
      updatedAt: Date.now(),
    });
    const sameName = await this.repo.findByNameKey(savedPlateNameKey(plate.name));
    if (sameName !== null && sameName.id !== plate.id) throw new DuplicateSavedPlateError();
    try {
      await this.repo.save(plate);
    } catch (error) {
      // Otro guardado con el mismo nombre ganó la carrera entre la lectura de arriba y esta escritura.
      if (error instanceof Error && error.name === 'ConstraintError') throw new DuplicateSavedPlateError();
      throw error;
    }
    return plate;
  }
}
