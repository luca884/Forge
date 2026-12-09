import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { FgInputComponent } from '@core/shared/ui';
import { localDayId } from '@features/health/domain/local-day';
import { ACTIVITY_OPTIONS, GOAL_OPTIONS, PACE_OPTIONS, SEX_OPTIONS } from '../format/goals-format';
import type { GoalsForm } from '../goals-form';

const SELECT = 'h-11 min-w-0 px-2 rounded-[10px] bg-surface border border-ink-2 text-ink t-body';

@Component({
  selector: 'fg-goals-profile-fields',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, FgInputComponent],
  template: `
    <div [formGroup]="form()" class="flex flex-col gap-4">
      <label class="grid min-w-0 gap-1">
        <span class="t-caption text-ink-2">Sexo</span>
        <select formControlName="sex" class="${SELECT}">
          <option value="">Elegí uno</option>
          @for (option of sexes; track option.value) { <option [value]="option.value">{{ option.label }}</option> }
        </select>
      </label>
      <label class="grid min-w-0 gap-1">
        <span class="t-caption text-ink-2">Fecha de nacimiento</span>
        <input type="date" formControlName="birthDate" [max]="today" class="${SELECT}" />
      </label>
      <fg-input label="Altura" suffix="cm" formControlName="heightCm" inputmode="decimal" [tabularNums]="true" />
      <label class="grid min-w-0 gap-1">
        <span class="t-caption text-ink-2">Nivel de actividad</span>
        <select formControlName="activityLevel" class="${SELECT}">
          <option value="">Elegí uno</option>
          @for (option of activities; track option.value) { <option [value]="option.value">{{ option.label }}</option> }
        </select>
      </label>
      <label class="grid min-w-0 gap-1">
        <span class="t-caption text-ink-2">Objetivo</span>
        <select formControlName="goal" class="${SELECT}">
          @for (option of goals; track option.value) { <option [value]="option.value">{{ option.label }}</option> }
        </select>
      </label>
      @if (form().controls.goal.value === 'lose') {
        <label class="grid min-w-0 gap-1">
          <span class="t-caption text-ink-2">Ritmo</span>
          <select formControlName="losePacePct" class="${SELECT}">
            @for (option of paces; track option.value) { <option [value]="option.value">{{ option.label }}</option> }
          </select>
        </label>
      }
      <fg-input label="Proteína (g por kg)" helper="Entre 1,6 y 2,2." formControlName="proteinPerKg"
        inputmode="decimal" [tabularNums]="true" />
    </div>
  `,
})
export class GoalsProfileFieldsComponent {
  readonly form = input.required<GoalsForm>();

  protected readonly today = localDayId(new Date());
  protected readonly sexes = SEX_OPTIONS;
  protected readonly activities = ACTIVITY_OPTIONS;
  protected readonly goals = GOAL_OPTIONS;
  protected readonly paces = PACE_OPTIONS;
}
