import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { UpNavigationService } from '@shell/navigation/up-navigation.service';
import { FgButtonComponent, FgCardComponent, FgPageHeaderComponent } from '@core/shared/ui';
import { FoodRepository } from '../../domain/food.repository';
import { DeleteFoodUseCase } from '../../domain/use-cases/delete-food.use-case';
import { SaveFoodUseCase } from '../../domain/use-cases/save-food.use-case';
import {
  applyProductDraft,
  readBarcodePrefill,
  type BarcodePrefill,
} from '../components/barcode-lookup.component';
import { createNewFoodForm, newFoodInput, NewFoodFieldsComponent } from '../components/new-food-fields.component';
import { formatDecimal } from '../format/food-format';
import { NUTRIENT_BASIS } from '../format/food-portion';

@Component({
  selector: 'fg-food-form-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, FgPageHeaderComponent, FgButtonComponent, FgCardComponent, NewFoodFieldsComponent],
  template: `
    <fg-page-header
      [title]="editingId === null ? 'Nuevo alimento' : 'Editar alimento'"
      leadingIcon="chevron-left"
      (leadingClick)="back()"
    />

    <div class="px-4 pt-3 pb-6 flex flex-col gap-4" [attr.aria-busy]="isLoading() || isBusy()">
      @if (isLoading()) {
        <p class="t-body text-ink-2">Cargando...</p>
      } @else if (isReady()) {
        <fg-card>
          <form [formGroup]="form" (ngSubmit)="onSubmit()" class="flex flex-col gap-4">
            <fg-new-food-fields [form]="form" />

            @if (barcode(); as code) {
              <p class="t-caption text-ink-2">Código de barras: {{ code }}</p>
            }

            <button type="submit" fg-button variant="primary" size="lg" class="w-full" [disabled]="isBusy()">
              Guardar
            </button>
          </form>
        </fg-card>

        @if (editingId !== null) {
          <button
            type="button"
            fg-button
            variant="destructive"
            size="lg"
            class="w-full"
            [disabled]="isBusy()"
            (click)="onDelete()"
          >
            Borrar alimento
          </button>
        }
      }

      @if (formError(); as message) {
        <p class="t-body-sm text-danger" role="alert">{{ message }}</p>
      }
    </div>
  `,
})
export class FoodFormPage implements OnInit {
  private readonly router = inject(Router);
  private readonly navigation = inject(UpNavigationService);
  private readonly repository = inject(FoodRepository);
  private readonly saveFood = inject(SaveFoodUseCase);
  private readonly deleteFood = inject(DeleteFoodUseCase);

  protected readonly editingId = inject(ActivatedRoute).snapshot.paramMap.get('id');
  /**
   * Lo que dejó la búsqueda por código en el catálogo: el borrador del envase y el código con el que
   * se encontró. Solo llega al dar de alta; editar un alimento guardado no lo toca.
   */
  protected readonly prefill: BarcodePrefill | undefined = readBarcodePrefill(
    this.router.getCurrentNavigation()?.extras.state,
  );
  /** El código normalizado del envase: se guarda con el alimento para encontrarlo la próxima vez. */
  protected readonly barcode = signal(this.prefill?.gtin ?? null);
  protected readonly isLoading = signal(this.editingId !== null);
  protected readonly isReady = signal(this.editingId === null);
  protected readonly isBusy = signal(false);
  protected readonly formError = signal<string | null>(null);

  protected readonly form = createNewFoodForm();

  ngOnInit(): void {
    if (this.editingId !== null) void this.load(this.editingId);
    else if (this.prefill !== undefined) applyProductDraft(this.form, this.prefill.draft);
  }

  private async load(id: string): Promise<void> {
    try {
      const food = await this.repository.get(id);
      if (food === null) {
        this.formError.set('No existe ese alimento.');
        return;
      }
      // El código de barras no se edita en esta pantalla (llega con el escaneo): no se toca.
      this.form.setValue({
        name: food.name,
        nutrientBasis: NUTRIENT_BASIS.PER_100G,
        kcalPer100g: formatDecimal(food.kcalPer100g),
        proteinPer100g: formatDecimal(food.proteinPer100g),
        carbsPer100g: formatDecimal(food.carbsPer100g),
        fatPer100g: formatDecimal(food.fatPer100g),
        servingGrams: food.servingGrams === undefined ? '' : formatDecimal(food.servingGrams),
        servingLabel: food.servingLabel ?? '',
      });
      this.isReady.set(true);
    } catch (err) {
      this.formError.set(err instanceof Error ? err.message : 'No se pudo cargar el alimento.');
    } finally {
      this.isLoading.set(false);
    }
  }

  protected onSubmit(): void {
    const value = this.form.getRawValue();
    const code = this.barcode();
    // El caso de uso valida también los campos vacíos y devuelve el mensaje del dominio.
    void this.commit(
      () => this.saveFood.execute({
        ...newFoodInput(value),
        // Al editar no se manda el código: lo guardado se conserva tal cual (D9).
        ...(this.editingId === null && code !== null ? { gtin: code } : {}),
        ...(this.editingId === null ? {} : { id: this.editingId }),
      }),
      'No se pudo guardar el alimento.',
    );
  }

  protected onDelete(): void {
    const id = this.editingId;
    if (id !== null) void this.commit(() => this.deleteFood.execute(id), 'No se pudo borrar el alimento.');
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
