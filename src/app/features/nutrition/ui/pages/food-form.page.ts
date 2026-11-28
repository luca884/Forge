import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { FgButtonComponent, FgCardComponent, FgInputComponent, FgPageHeaderComponent } from '@core/shared/ui';
import { FoodRepository } from '../../domain/food.repository';
import { DeleteFoodUseCase } from '../../domain/use-cases/delete-food.use-case';
import { SaveFoodUseCase } from '../../domain/use-cases/save-food.use-case';
import { formatDecimal, parseDecimal } from '../format/food-format';

const NUTRIENTS = [
  { control: 'kcalPer100g', label: 'Calorías (kcal)' },
  { control: 'proteinPer100g', label: 'Proteína (g)' },
  { control: 'carbsPer100g', label: 'Carbohidratos (g)' },
  { control: 'fatPer100g', label: 'Grasas (g)' },
] as const;

@Component({
  selector: 'fg-food-form-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, FgPageHeaderComponent, FgInputComponent, FgButtonComponent, FgCardComponent],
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
            <fg-input label="Nombre" formControlName="name" required />

            <fieldset>
              <legend class="t-caption text-ink-2 mb-1.5">Valores cada 100 g</legend>
              <div class="grid grid-cols-2 gap-3">
                @for (nutrient of nutrients; track nutrient.control) {
                  <fg-input
                    [label]="nutrient.label"
                    inputmode="decimal"
                    [tabularNums]="true"
                    [formControlName]="nutrient.control"
                    required
                  />
                }
              </div>
            </fieldset>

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
  private readonly repository = inject(FoodRepository);
  private readonly saveFood = inject(SaveFoodUseCase);
  private readonly deleteFood = inject(DeleteFoodUseCase);

  protected readonly editingId = inject(ActivatedRoute).snapshot.paramMap.get('id');
  protected readonly nutrients = NUTRIENTS;
  protected readonly isLoading = signal(this.editingId !== null);
  protected readonly isReady = signal(this.editingId === null);
  protected readonly isBusy = signal(false);
  protected readonly formError = signal<string | null>(null);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: '',
    kcalPer100g: '',
    proteinPer100g: '',
    carbsPer100g: '',
    fatPer100g: '',
  });

  ngOnInit(): void {
    if (this.editingId !== null) void this.load(this.editingId);
  }

  private async load(id: string): Promise<void> {
    try {
      const food = await this.repository.get(id);
      if (food === null) {
        this.formError.set('No existe ese alimento.');
        return;
      }
      this.form.setValue({
        name: food.name,
        kcalPer100g: formatDecimal(food.kcalPer100g),
        proteinPer100g: formatDecimal(food.proteinPer100g),
        carbsPer100g: formatDecimal(food.carbsPer100g),
        fatPer100g: formatDecimal(food.fatPer100g),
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
    // El caso de uso valida también los campos vacíos y devuelve el mensaje del dominio.
    void this.commit(
      () => this.saveFood.execute({
        id: this.editingId ?? undefined,
        name: value.name,
        kcalPer100g: parseDecimal(value.kcalPer100g),
        proteinPer100g: parseDecimal(value.proteinPer100g),
        carbsPer100g: parseDecimal(value.carbsPer100g),
        fatPer100g: parseDecimal(value.fatPer100g),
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
    return this.router.navigate(['/nutrition', 'foods']);
  }
}
