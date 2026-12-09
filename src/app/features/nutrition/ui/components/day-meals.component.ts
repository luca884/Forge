import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FgButtonComponent } from '@core/shared/ui';
import { MEALS, totalNutrients, type Meal, type MealEntry } from '../../domain/meal-entry.entity';
import { MEAL_LABELS } from '../format/meal-format';
import { formatConsumed, formatItemCount, formatKcalOf, formatMealRow, formatQuantity } from '../format/nutrition-day-format';
import { mealRows, type MealRow } from '../format/plate-rows';
import { CollapsePanelComponent } from './collapse-panel.component';
import { SaveAsPlateComponent } from './save-as-plate.component';

interface MealGroup {
  readonly meal: Meal;
  readonly rows: readonly MealRow[];
  readonly count: string;
  readonly subtotal: string;
}

const EMPTY_COPY: Readonly<Record<Meal, string>> = {
  breakfast: 'Todavía no registraste nada en desayuno.',
  lunch: 'Todavía no registraste nada en almuerzo.',
  teaTime: 'Todavía no registraste nada en merienda.',
  dinner: 'Todavía no registraste la cena.',
  snack: 'Todavía no registraste nada en snack.',
};

/**
 * Lo que se carga el día, por momento y plegable (acordeón). Las comidas de un plato van juntas bajo
 * su nombre y subtotal. Arranca abierto el momento sugerido (solo hoy) o, otro día, el primero con comidas.
 */
@Component({
  selector: 'fg-day-meals',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, RouterLink, FgButtonComponent, CollapsePanelComponent, SaveAsPlateComponent],
  templateUrl: './day-meals.component.html',
})
export class DayMealsComponent implements OnInit {
  /** Los cinco momentos, con o sin comidas. */
  readonly groups = input.required<readonly { meal: Meal; entries: readonly MealEntry[] }[]>();
  /** El momento sugerido por la hora; `null` cuando el día mostrado no es hoy. */
  readonly suggested = input<Meal | null>(null);
  /** El momento al que se acaba de agregar: se resalta un rato. */
  readonly highlight = input<Meal | null>(null);
  readonly dayQuery = input<string | null>(null);
  /** Guardar como plato necesita el catálogo y los platos: solo lo ofrece la pantalla de Comidas. */
  readonly canSavePlates = input(false);
  /** Dentro de la tarjeta «Comidas» de Salud: el título es un nivel más abajo y no más grande que el de la tarjeta. */
  readonly embedded = input(false);

  protected readonly mealLabel = MEAL_LABELS;
  /** El contexto de un ng-template no tiene tipo: este método le da tipo al momento para leer su nombre. */
  protected mealName(meal: keyof typeof MEAL_LABELS): string {
    return MEAL_LABELS[meal];
  }
  protected readonly emptyCopy = EMPTY_COPY;
  protected readonly mealRow = formatMealRow;
  protected readonly subtotal = formatConsumed;
  protected readonly meals = computed<MealGroup[]>(() => this.groups().map(({ meal, entries }) => {
    const rows = mealRows(entries);
    return { meal, rows, count: formatItemCount(rows.length), subtotal: formatKcalOf(totalNutrients(entries)) };
  }));
  protected readonly isEmpty = computed(() => this.groups().every(({ entries }) => entries.length === 0));
  protected readonly open = signal<ReadonlySet<Meal>>(new Set());
  protected readonly allOpen = computed(() => MEALS.every((meal) => this.open().has(meal)));
  protected readonly selecting = signal(false);
  protected readonly selected = signal<readonly string[]>([]);
  protected readonly saving = signal<{ ids: readonly string[]; name: string } | null>(null);
  protected readonly notice = signal<string | null>(null);

  ngOnInit(): void {
    const first = this.suggested() ?? this.groups().find(({ entries }) => entries.length > 0)?.meal;
    this.open.set(new Set(first === undefined ? [] : [first]));
  }

  protected toggleMeal(meal: Meal): void {
    this.open.update((open) => new Set(open.has(meal) ? [...open].filter((other) => other !== meal) : [...open, meal]));
  }

  protected toggleAll(): void {
    this.open.set(this.allOpen() ? new Set() : new Set(MEALS));
  }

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
