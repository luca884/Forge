import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { FgButtonComponent, FgCardComponent, FgInputComponent, FgPageHeaderComponent } from '@core/shared/ui';
import { foodNameKey, type Food } from '../../domain/food.entity';
import { ListFoodsUseCase } from '../../domain/use-cases/list-foods.use-case';
import { formatFoodNutrients } from '../format/food-format';

@Component({
  selector: 'fg-foods-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, FgPageHeaderComponent, FgInputComponent, FgButtonComponent, FgCardComponent],
  template: `
    <fg-page-header title="Alimentos" leadingIcon="chevron-left" (leadingClick)="back()" />

    <div class="px-4 pt-3 pb-6 flex flex-col gap-4" [attr.aria-busy]="foods() === null && !loadError()">
      <fg-input label="Buscar alimentos" [ngModel]="query()" (ngModelChange)="query.set($event)" />

      @if (loadError()) {
        <p class="t-body-sm text-danger" role="alert">{{ loadError() }}</p>
      } @else if (foods() === null) {
        <p class="t-body text-ink-2">Cargando...</p>
      } @else if (foods()?.length === 0) {
        <p class="t-body text-ink-2">Todavía no cargaste alimentos.</p>
      } @else if (filteredFoods().length === 0) {
        <p class="t-body text-ink-2">No hay alimentos que coincidan.</p>
      } @else {
        <fg-card [padding]="0">
          <ul class="divide-y divide-line">
            @for (food of filteredFoods(); track food.id) {
              <li>
                <a [routerLink]="[food.id, 'edit']" class="flex flex-col gap-1 px-4 py-3">
                  <span class="t-body text-ink">{{ food.name }}</span>&ngsp;
                  <span class="t-caption text-ink-2 tabular-nums">{{ formatNutrients(food) }}</span>
                </a>
              </li>
            }
          </ul>
        </fg-card>
      }

      <button type="button" fg-button variant="primary" size="lg" class="w-full" (click)="newFood()">
        Nuevo alimento
      </button>
    </div>
  `,
})
export class FoodsPage implements OnInit {
  private readonly listFoods = inject(ListFoodsUseCase);
  private readonly router = inject(Router);

  protected readonly foods = signal<Food[] | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly query = signal('');
  protected readonly filteredFoods = computed(() => {
    const query = foodNameKey(this.query());
    return (this.foods() ?? []).filter((food) => food.nameKey.includes(query));
  });
  protected readonly formatNutrients = formatFoodNutrients;

  ngOnInit(): void {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      this.foods.set(await this.listFoods.execute());
    } catch (err) {
      this.loadError.set(err instanceof Error ? err.message : 'No se pudieron cargar los alimentos.');
    }
  }

  protected newFood(): void {
    void this.router.navigate(['/nutrition', 'foods', 'new']);
  }

  protected back(): void {
    void this.router.navigate(['/health']);
  }
}
