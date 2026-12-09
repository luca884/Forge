import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FgButtonComponent } from '@core/shared/ui';
import type { Meal, MealEntry } from '../../domain/meal-entry.entity';
import { MEAL_LABELS } from '../format/meal-format';
import { formatConsumed, formatMealRow, formatQuantity } from '../format/nutrition-day-format';
import { mealRows, type MealRow } from '../format/plate-rows';
import { SaveAsPlateComponent } from './save-as-plate.component';

interface MealGroup {
  readonly meal: Meal;
  readonly rows: readonly MealRow[];
}

/** Lo que se carga el día, por momento. Las comidas de un plato van juntas bajo su nombre y subtotal. */
@Component({
  selector: 'fg-day-meals',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, RouterLink, FgButtonComponent, SaveAsPlateComponent],
  templateUrl: './day-meals.component.html',
})
export class DayMealsComponent {
  readonly groups = input.required<readonly { meal: Meal; entries: readonly MealEntry[] }[]>();
  readonly dayQuery = input<string | null>(null);
  /** Guardar como plato necesita el catálogo y los platos: solo lo ofrece la pantalla de Comidas. */
  readonly canSavePlates = input(false);

  protected readonly mealLabel = MEAL_LABELS;
  protected readonly mealRow = formatMealRow;
  protected readonly subtotal = formatConsumed;
  protected readonly meals = computed<MealGroup[]>(() => this.groups().map(({ meal, entries }) => ({ meal, rows: mealRows(entries) })));
  protected readonly selecting = signal(false);
  protected readonly selected = signal<readonly string[]>([]);
  protected readonly saving = signal<{ ids: readonly string[]; name: string } | null>(null);
  protected readonly notice = signal<string | null>(null);

  protected pickLabel(entry: MealEntry): string {
    return `Elegir ${entry.foodName} · ${formatQuantity(entry.grams)} g`;
  }

  protected toggleSelecting(): void {
    this.selecting.update((on) => !on);
    this.selected.set([]);
  }

  protected toggle(id: string): void {
    this.selected.update((ids) => (ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]));
  }

  protected savePlateGroup(entries: readonly MealEntry[], name: string): void {
    this.startSaving(entries.map(({ id }) => id), name);
  }

  protected startSaving(ids: readonly string[], name: string): void {
    this.notice.set(null);
    this.saving.set({ ids, name });
  }

  protected onSaved(name: string): void {
    this.saving.set(null);
    this.selecting.set(false);
    this.selected.set([]);
    this.notice.set(`Plato «${name}» guardado.`);
  }
}
