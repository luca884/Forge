import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, FormRecord, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { FgButtonComponent, FgCardComponent, FgInputComponent, FgPageHeaderComponent } from '@core/shared/ui';
import { UpNavigationService } from '@shell/navigation/up-navigation.service';
import { map } from 'rxjs';
import type { Food } from '../../domain/food.entity';
import { plateTotals } from '../../domain/plate-totals';
import { SavedPlateNotFoundError } from '../../domain/plate-errors';
import { DeleteSavedPlateUseCase } from '../../domain/use-cases/delete-saved-plate.use-case';
import { GetSavedPlateUseCase } from '../../domain/use-cases/get-saved-plate.use-case';
import { ListFoodsUseCase } from '../../domain/use-cases/list-foods.use-case';
import { SaveSavedPlateUseCase } from '../../domain/use-cases/save-saved-plate.use-case';
import { FoodPickerComponent } from '../components/food-picker.component';
import { PlateDeleteComponent } from '../components/plate-delete.component';
import { PlateItemFieldsComponent, type PlateItemRow } from '../components/plate-item-fields.component';
import { formatDecimal, parseDecimal } from '../format/food-format';
import { formatConsumed } from '../format/nutrition-day-format';
import { MISSING_FOOD_LABEL, MISSING_FOOD_WARNING } from '../format/plate-format';

@Component({
  selector: 'fg-plate-form-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule, FgPageHeaderComponent, FgCardComponent, FgInputComponent, FgButtonComponent,
    FoodPickerComponent, PlateItemFieldsComponent, PlateDeleteComponent,
  ],
  templateUrl: './plate-form.page.html',
})
export class PlateFormPage implements OnInit {
  private readonly navigation = inject(UpNavigationService);
  private readonly listFoods = inject(ListFoodsUseCase);
  private readonly getPlate = inject(GetSavedPlateUseCase);
  private readonly savePlate = inject(SaveSavedPlateUseCase);
  private readonly deletePlate = inject(DeleteSavedPlateUseCase);

  protected readonly editingId = inject(ActivatedRoute).snapshot.paramMap.get('id');
  protected readonly missingWarning = MISSING_FOOD_WARNING;
  protected readonly foods = signal<Food[]>([]);
  protected readonly isLoading = signal(true);
  protected readonly isReady = signal(false);
  protected readonly isBusy = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly form = new FormGroup({ name: new FormControl('', { nonNullable: true }) });
  /** Un campo de gramos por alimento del plato, en el orden en que se agregaron. */
  protected readonly grams = new FormRecord<FormControl<string>>({});
  private readonly foodIds = signal<readonly string[]>([]);
  private readonly gramsText = toSignal(
    this.grams.valueChanges.pipe(map(() => this.grams.getRawValue())), { initialValue: {} as Record<string, string> },
  );

  protected readonly rows = computed<PlateItemRow[]>(() => {
    const byId = new Map(this.foods().map((food) => [food.id, food.name]));
    return this.foodIds().map((foodId) => ({ foodId, label: byId.get(foodId) ?? MISSING_FOOD_LABEL }));
  });
  protected readonly summary = computed(() => {
    const text = this.gramsText();
    const items = this.foodIds().map((foodId) => ({ foodId, grams: parseDecimal(text[foodId] ?? '') || 0 }));
    return plateTotals({ items }, this.foods());
  });
  protected readonly totals = computed(() => formatConsumed(this.summary().totals));

  ngOnInit(): void {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      this.foods.set(await this.listFoods.execute());
      if (this.editingId !== null) {
        const plate = await this.getPlate.execute(this.editingId);
        if (plate === null) throw new SavedPlateNotFoundError();
        this.form.controls.name.setValue(plate.name);
        for (const { foodId, grams } of plate.items) this.addField(foodId, formatDecimal(grams));
      }
      this.isReady.set(true);
    } catch (err) {
      this.formError.set(err instanceof Error ? err.message : 'No se pudo cargar el plato.');
    } finally {
      this.isLoading.set(false);
    }
  }

  private addField(foodId: string, grams: string): void {
    this.grams.addControl(foodId, new FormControl(grams, { nonNullable: true }));
    this.foodIds.update((ids) => [...ids, foodId]);
  }

  protected add(food: Food): void {
    if (this.foodIds().includes(food.id)) {
      this.formError.set('Ese alimento ya está en el plato.');
      return;
    }
    this.formError.set(null);
    this.addField(food.id, '');
  }

  protected remove(foodId: string): void {
    this.foodIds.update((ids) => ids.filter((id) => id !== foodId));
    this.grams.removeControl(foodId);
  }

  protected onSubmit(): void {
    // El caso de uso valida el nombre, los gramos vacíos y el nombre repetido, y devuelve el mensaje.
    const items = this.foodIds().map((foodId) => ({ foodId, grams: parseDecimal(this.grams.controls[foodId]?.value ?? '') }));
    const id = this.editingId ?? undefined;
    void this.commit(() => this.savePlate.execute({ ...(id === undefined ? {} : { id }), name: this.form.controls.name.value, items }), 'No se pudo guardar el plato.');
  }

  protected onDelete(): void {
    const id = this.editingId;
    if (id !== null) void this.commit(() => this.deletePlate.execute(id), 'No se pudo borrar el plato.');
  }

  private async commit(action: () => Promise<unknown>, fallback: string): Promise<void> {
    if (!this.isReady() || this.isBusy()) return;
    this.isBusy.set(true);
    this.formError.set(null);
    try {
      await action();
      await this.back();
    } catch (err) {
      this.formError.set(err instanceof Error ? err.message : fallback);
    } finally {
      this.isBusy.set(false);
    }
  }

  protected back(): Promise<boolean> {
    return this.navigation.up();
  }
}
