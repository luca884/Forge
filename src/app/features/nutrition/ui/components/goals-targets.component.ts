import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { FgButtonComponent, FgCardComponent, FgInputComponent } from '@core/shared/ui';
import type { NutritionTargets } from '../../domain/targets/nutrition-targets.model';
import { previewTargets, type GoalsForm, type GoalsFormValue } from '../goals-form';

const TARGETS = [
  { control: 'kcalOverride', key: 'kcal', label: 'Calorías', unit: 'kcal' },
  { control: 'proteinOverrideG', key: 'proteinG', label: 'Proteína', unit: 'g' },
  { control: 'carbsOverrideG', key: 'carbsG', label: 'Carbohidratos', unit: 'g' },
  { control: 'fatOverrideG', key: 'fatG', label: 'Grasas', unit: 'g' },
] as const satisfies readonly {
  control: keyof GoalsFormValue; key: keyof NutritionTargets; label: string; unit: string;
}[];

@Component({
  selector: 'fg-goals-targets',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, FgButtonComponent, FgCardComponent, FgInputComponent],
  template: `
    <fg-card>
      <h2 class="font-semibold text-ink">Metas diarias</h2>
      @if (weightKg() === null) {
        <p class="mt-2 t-body text-ink-2">Registrá tu peso para calcular las metas.</p>
        <a class="mt-2 inline-flex h-9 items-center text-sm text-accent-ink underline touch-target"
          routerLink="/health/body/new">Registrar mi peso</a>
      } @else {
        @let result = preview();
        @if (result.kind === 'incomplete') {
          <p class="mt-2 t-body text-ink-2">Completá tus datos para ver las metas.</p>
        } @else if (result.kind === 'invalid') {
          <p class="mt-2 t-body-sm text-danger">{{ result.message }}</p>
        } @else {
          <p class="mt-2 t-body-sm text-ink-2 tabular-nums">
            Reposo: {{ result.restingKcal }} kcal · Mantenimiento: {{ result.maintenanceKcal }} kcal
          </p>
          <p class="mt-1 t-body-sm text-ink-2">
            Dejá un campo vacío para usar la calculada, o escribí tu propia meta.
          </p>
          <div [formGroup]="form()" class="mt-3 grid grid-cols-2 gap-3">
            @for (target of targets; track target.control) {
              <div class="flex flex-col gap-1">
                <fg-input [label]="target.label" [suffix]="target.unit" [formControlName]="target.control"
                  [placeholder]="'' + result.calculated[target.key]" inputmode="decimal" [tabularNums]="true" />
                <span data-reference class="t-body-sm text-ink-2 tabular-nums">
                  Calculada: {{ result.calculated[target.key] }} {{ target.unit }}
                </span>
                @if (value()[target.control] !== '') {
                  <button type="button" fg-button size="sm" variant="ghost" class="self-start"
                    [attr.aria-label]="'Usar la calculada: ' + target.label" (click)="reset(target.control)">
                    Usar la calculada
                  </button>
                }
              </div>
            }
          </div>
        }
      }
    </fg-card>
  `,
})
export class GoalsTargetsComponent {
  readonly form = input.required<GoalsForm>();
  /** Lo escrito en el formulario, siempre al día: de ahí salen las metas calculadas. */
  readonly value = input.required<GoalsFormValue>();
  /** El último peso registrado en kg; `null` si no hay ninguno. */
  readonly weightKg = input.required<number | null>();
  readonly today = input.required<string>();

  protected readonly targets = TARGETS;
  protected readonly preview = computed(() => previewTargets(this.value(), this.weightKg() ?? 0, this.today()));

  protected reset(control: (typeof TARGETS)[number]['control']): void {
    this.form().controls[control].setValue('');
  }
}
