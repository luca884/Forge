import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FgButtonComponent, FgInputComponent } from '@core/shared/ui';
import { foodNameKey, type Food } from '../../domain/food.entity';
import { formatFoodNutrients } from '../format/food-format';

@Component({
  selector: 'fg-food-picker',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, FgInputComponent, FgButtonComponent],
  template: `
    <fieldset class="flex flex-col gap-3">
      <legend class="t-body text-ink mb-1.5">Alimento</legend>
      @if (shown(); as food) {
        <p class="t-body text-ink">{{ food.name }}</p>
        <p class="t-caption text-ink-2 tabular-nums">{{ formatNutrients(food) }}</p>
      }
      <fg-input label="Buscar alimentos" [formControl]="search" />
      @if (foods().length === 0) {
        <p class="t-body text-ink-2">Todavía no cargaste alimentos.</p>
      } @else if (filteredFoods().length === 0) {
        <p class="t-body text-ink-2">No hay alimentos que coincidan.</p>
      } @else {
        <ul class="divide-y divide-line max-h-48 overflow-y-auto">
          @for (food of filteredFoods(); track food.id) {
            <li>
              <button type="button" class="t-body w-full text-left py-2 text-ink" (click)="choose(food)">
                {{ food.name }}
              </button>
            </li>
          }
        </ul>
      }
      <button type="button" fg-button (click)="newFood.emit()">No lo encuentro: cargar alimento nuevo</button>
    </fieldset>
  `,
})
export class FoodPickerComponent {
  readonly foods = input.required<readonly Food[]>();
  /** El alimento que indica quien la usa, por encima del último clic; sin él manda el clic. */
  readonly selection = input<Food | null>(null);
  readonly chosen = output<Food>();
  readonly newFood = output<void>();

  // Reactive forms, no `ngModel`: NgModel arrastra código de `@angular/forms` al bundle inicial.
  protected readonly search = new FormControl('', { nonNullable: true });
  private readonly query = toSignal(this.search.valueChanges, { initialValue: '' });
  private readonly picked = signal<Food | null>(null);
  protected readonly shown = computed(() => this.selection() ?? this.picked());
  protected readonly formatNutrients = formatFoodNutrients;
  protected readonly filteredFoods = computed(() => {
    const query = foodNameKey(this.query());
    return this.foods().filter((food) => food.nameKey.includes(query));
  });

  protected choose(food: Food): void {
    this.picked.set(food);
    this.chosen.emit(food);
  }
}
