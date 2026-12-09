import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FgButtonComponent, FgCardComponent, FgPageHeaderComponent } from '@core/shared/ui';
import { UpNavigationService } from '@shell/navigation/up-navigation.service';
import { plateTotals } from '../../domain/plate-totals';
import { ListFoodsUseCase } from '../../domain/use-cases/list-foods.use-case';
import { ListSavedPlatesUseCase } from '../../domain/use-cases/list-saved-plates.use-case';
import { SetSavedPlateFavoriteUseCase } from '../../domain/use-cases/set-saved-plate-favorite.use-case';
import { FavoriteToggleComponent } from '../components/favorite-toggle.component';
import { formatConsumed } from '../format/nutrition-day-format';
import { MISSING_FOOD_WARNING } from '../format/plate-format';

interface PlateRow {
  readonly id: string;
  readonly name: string;
  readonly totals: string;
  readonly missingFood: boolean;
  readonly favorite: boolean;
}

@Component({
  selector: 'fg-plates-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, FgPageHeaderComponent, FgButtonComponent, FgCardComponent, FavoriteToggleComponent],
  template: `
    <fg-page-header title="Mis platos" leadingIcon="chevron-left" (leadingClick)="back()" />

    <div class="px-4 pt-3 pb-6 flex flex-col gap-4" [attr.aria-busy]="plates() === null && !loadError()">
      @if (favoriteError()) {
        <p class="t-body-sm text-danger" role="alert">{{ favoriteError() }}</p>
      }
      @if (loadError()) {
        <p class="t-body-sm text-danger" role="alert">{{ loadError() }}</p>
      } @else if (plates() === null) {
        <p class="t-body text-ink-2">Cargando...</p>
      } @else if (plates()?.length === 0) {
        <p class="t-body text-ink-2">Todavía no armaste platos.</p>
      } @else {
        <fg-card [padding]="0">
          <ul class="divide-y divide-line">
            @for (plate of plates(); track plate.id) {
              <li class="flex items-center pr-1">
                <a [routerLink]="[plate.id, 'edit']" class="flex min-w-0 flex-1 flex-col gap-1 px-4 py-3">
                  <span class="t-body text-ink">{{ plate.name }}</span>&ngsp;
                  <span class="t-caption text-ink-2 tabular-nums">{{ plate.totals }}</span>&ngsp;
                  @if (plate.missingFood) {
                    <span class="t-caption text-danger">{{ missingWarning }}</span>
                  }
                </a>
                <fg-favorite-toggle [name]="plate.name" [favorite]="plate.favorite" (toggled)="setFavorite(plate, $event)" />
              </li>
            }
          </ul>
        </fg-card>
      }

      <button type="button" fg-button variant="primary" size="lg" class="w-full" (click)="newPlate()">
        Nuevo plato
      </button>
    </div>
  `,
})
export class PlatesPage implements OnInit {
  private readonly listPlates = inject(ListSavedPlatesUseCase);
  private readonly listFoods = inject(ListFoodsUseCase);
  private readonly setPlateFavorite = inject(SetSavedPlateFavoriteUseCase);
  private readonly router = inject(Router);
  private readonly navigation = inject(UpNavigationService);

  protected readonly plates = signal<PlateRow[] | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly favoriteError = signal<string | null>(null);
  protected readonly missingWarning = MISSING_FOOD_WARNING;

  ngOnInit(): void {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      const [plates, foods] = await Promise.all([this.listPlates.execute(), this.listFoods.execute()]);
      this.plates.set(plates.map((plate) => {
        const { totals, missingFoodIds } = plateTotals(plate, foods);
        return { id: plate.id, name: plate.name, totals: formatConsumed(totals), missingFood: missingFoodIds.length > 0, favorite: plate.favorite === true };
      }));
    } catch (err) {
      this.loadError.set(err instanceof Error ? err.message : 'No se pudieron cargar los platos.');
    }
  }

  protected async setFavorite(plate: PlateRow, favorite: boolean): Promise<void> {
    this.favoriteError.set(null);
    try {
      await this.setPlateFavorite.execute(plate.id, favorite);
      this.plates.update((list) => list?.map((item) => (item.id === plate.id ? { ...item, favorite } : item)) ?? null);
    } catch {
      this.favoriteError.set('No se pudo cambiar el favorito.');
    }
  }

  protected newPlate(): void {
    void this.router.navigate(['/nutrition', 'plates', 'new']);
  }

  protected back(): void {
    void this.navigation.up();
  }
}
