import { Injectable, inject } from '@angular/core';
import { generateUUID } from '@core/shared/utils/uuid';
import { DuplicateFoodBarcodeError, DuplicateFoodError, createFood, foodNameKey, type Food, type FoodInput } from '../food.entity';
import { FoodRepository } from '../food.repository';

/** Lo que carga el usuario: sin `id` es un alimento nuevo; la hora de guardado la pone el caso de uso. */
export type SaveFoodInput = Omit<FoodInput, 'id' | 'updatedAt'> & { readonly id?: string };

/** Lo que el envase agrega al alimento (ver `Food`); se conserva al editar si el pedido no lo dice. */
type PackagingFields = Pick<Food, 'gtin' | 'servingGrams' | 'servingLabel'>;

/** La marca de favorito solo cambia cuando el pedido la nombra; si no, queda la guardada. */
function keptFavorite(stored: Food | null, input: SaveFoodInput): Pick<Food, 'favorite'> {
  return stored === null || 'favorite' in input ? {} : { favorite: stored.favorite };
}

/**
 * Los campos del envase que el pedido no nombra, tomados de lo que ya estaba guardado. Una clave
 * presente con `undefined` sí los quita: así se borra la porción del envase cuando corresponde.
 */
function keptPackaging(stored: Food | null, input: SaveFoodInput): PackagingFields {
  if (stored === null) return {};
  return {
    ...('gtin' in input ? {} : { gtin: stored.gtin }),
    ...('servingGrams' in input ? {} : { servingGrams: stored.servingGrams }),
    ...('servingLabel' in input ? {} : { servingLabel: stored.servingLabel }),
  };
}

@Injectable()
export class SaveFoodUseCase {
  private readonly repo = inject(FoodRepository);

  /**
   * Valida y guarda el alimento. Dos alimentos no pueden tener el mismo nombre (sin mayúsculas ni
   * tildes) ni el mismo código de barras: el código tiene que encontrar un solo alimento.
   *
   * Al editar, lo que el pedido no menciona se toma de lo guardado: el formulario manda solo el
   * nombre y los valores cada 100 g, y reescribir la fila sin el código ni la porción del envase
   * los borraría sin que nadie lo pida.
   */
  async execute(input: SaveFoodInput): Promise<Food> {
    const stored = input.id === undefined ? null : await this.repo.get(input.id);
    const food = createFood({
      ...input,
      ...keptPackaging(stored, input),
      ...keptFavorite(stored, input),
      id: input.id ?? generateUUID(),
      updatedAt: Date.now(),
    });
    const sameName = await this.repo.findByNameKey(foodNameKey(food.name));
    if (sameName !== null && sameName.id !== food.id) throw new DuplicateFoodError();
    if (food.gtin !== undefined) {
      const sameGtin = await this.repo.findByGtin(food.gtin);
      if (sameGtin !== null && sameGtin.id !== food.id) throw new DuplicateFoodBarcodeError();
    }
    await this.repo.save(food);
    return food;
  }
}
