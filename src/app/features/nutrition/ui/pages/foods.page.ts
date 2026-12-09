import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { UpNavigationService } from '@shell/navigation/up-navigation.service';
import { FgButtonComponent, FgCardComponent, FgInputComponent, FgPageHeaderComponent } from '@core/shared/ui';
import { foodNameKey, type Food } from '../../domain/food.entity';
import { ListFoodsUseCase } from '../../domain/use-cases/list-foods.use-case';
import { SetFoodFavoriteUseCase } from '../../domain/use-cases/set-food-favorite.use-case';
import { BarcodeLookupComponent, BARCODE_PREFILL_KEY, type BarcodePrefill } from '../components/barcode-lookup.component';
import { FavoriteToggleComponent } from '../components/favorite-toggle.component';
import { formatFoodNutrients } from '../format/food-format';

@Component({
  selector: 'fg-foods-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule, RouterLink, FgPageHeaderComponent, FgInputComponent, FgButtonComponent, FgCardComponent,
    BarcodeLookupComponent, FavoriteToggleComponent,
  ],
  template: `
    <fg-page-header title="Alimentos" leadingIcon="chevron-left" (leadingClick)="back()" />

    <div class="px-4 pt-3 pb-6 flex flex-col gap-4" [attr.aria-busy]="foods() === null && !loadError()">
      <fg-input label="Buscar alimentos" [formControl]="search" />

      <fg-card>
        <fg-barcode-lookup (existing)="openFood($event)" (prefill)="startFromCode($event)" />
      </fg-card>

      @if (favoriteError()) {
        <p class="t-body-sm text-danger" role="alert">{{ favoriteError() }}</p>
      }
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
              <li class="flex items-center pr-1">
                <a [routerLink]="[food.id, 'edit']" class="flex min-w-0 flex-1 flex-col gap-1 px-4 py-3">
                  <span class="t-body text-ink">{{ food.name }}</span>&ngsp;
                  <span class="t-caption text-ink-2 tabular-nums">{{ formatNutrients(food) }}</span>
                </a>
                <fg-favorite-toggle [name]="food.name" [favorite]="food.favorite === true" (toggled)="setFavorite(food, $event)" />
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
  private readonly setFoodFavorite = inject(SetFoodFavoriteUseCase);
  private readonly router = inject(Router);
  private readonly navigation = inject(UpNavigationService);

  protected readonly foods = signal<Food[] | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly favoriteError = signal<string | null>(null);
  // Reactive forms, no `ngModel`: NgModel arrastra código de `@angular/forms` al bundle inicial.
  protected readonly search = new FormControl('', { nonNullable: true });
  private readonly query = toSignal(this.search.valueChanges, { initialValue: '' });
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

  protected async setFavorite(food: Food, favorite: boolean): Promise<void> {
    this.favoriteError.set(null);
    try {
      await this.setFoodFavorite.execute(food.id, favorite);
      this.foods.update((list) => list?.map((item) => (item.id === food.id ? { ...item, favorite } : item)) ?? null);
    } catch {
      this.favoriteError.set('No se pudo cambiar el favorito.');
    }
  }

  protected newFood(): void {
    void this.router.navigate(['/nutrition', 'foods', 'new']);
  }

  /** El catálogo local gana: se abre el alimento guardado con las correcciones que ya tiene. */
  protected openFood(food: Food): void {
    void this.router.navigate(['/nutrition', 'foods', food.id, 'edit']);
  }

  /** Lo que llegó de afuera es un borrador: se edita en el formulario y se guarda recién con "Guardar". */
  protected startFromCode(prefill: BarcodePrefill): void {
    void this.router.navigate(['/nutrition', 'foods', 'new'], { state: { [BARCODE_PREFILL_KEY]: prefill } });
  }

  protected back(): void {
    void this.navigation.up();
  }
}
