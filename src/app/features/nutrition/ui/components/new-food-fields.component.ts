import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { FgInputComponent } from '@core/shared/ui';
import type { SaveFoodInput } from '../../domain/use-cases/save-food.use-case';
import { parseDecimal } from '../format/food-format';

const NUTRIENTS = [
  { control: 'kcalPer100g', label: 'Calorías (kcal)' },
  { control: 'proteinPer100g', label: 'Proteína (g)' },
  { control: 'carbsPer100g', label: 'Carbohidratos (g)' },
  { control: 'fatPer100g', label: 'Grasas (g)' },
] as const;

export function createNewFoodForm() {
  const blank = () => new FormControl('', { nonNullable: true });
  return new FormGroup({
    name: blank(),
    kcalPer100g: blank(),
    proteinPer100g: blank(),
    carbsPer100g: blank(),
    fatPer100g: blank(),
  });
}

type NewFoodForm = ReturnType<typeof createNewFoodForm>;

export function newFoodInput(value: ReturnType<NewFoodForm['getRawValue']>): SaveFoodInput {
  return {
    name: value.name,
    kcalPer100g: parseDecimal(value.kcalPer100g),
    proteinPer100g: parseDecimal(value.proteinPer100g),
    carbsPer100g: parseDecimal(value.carbsPer100g),
    fatPer100g: parseDecimal(value.fatPer100g),
  };
}

@Component({
  selector: 'fg-new-food-fields',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, FgInputComponent],
  template: `
    <div [formGroup]="form()" class="flex flex-col gap-3">
      <fg-input label="Nombre" formControlName="name" required />
      <fieldset>
        <legend class="t-caption text-ink-2 mb-1.5">Valores cada 100 g</legend>
        <div class="grid grid-cols-2 gap-3">
          @for (nutrient of nutrients; track nutrient.control) {
            <fg-input [label]="nutrient.label" [formControlName]="nutrient.control"
              inputmode="decimal" [tabularNums]="true" required />
          }
        </div>
      </fieldset>
    </div>
  `,
})
export class NewFoodFieldsComponent {
  readonly form = input.required<NewFoodForm>();
  protected readonly nutrients = NUTRIENTS;
}
