import { Injectable, inject } from '@angular/core';
import { SavedPlateNotFoundError } from '../plate-errors';
import { SavedPlateRepository } from '../saved-plate.repository';

@Injectable()
export class SetSavedPlateFavoriteUseCase {
  private readonly repo = inject(SavedPlateRepository);

  /** Marca o desmarca el plato como favorito sin tocar ningún otro campo. */
  async execute(id: string, favorite: boolean): Promise<void> {
    if (!(await this.repo.setFavorite(id, favorite))) throw new SavedPlateNotFoundError();
  }
}
