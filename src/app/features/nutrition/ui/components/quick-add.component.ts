import { ChangeDetectionStrategy, Component, ElementRef, Injector, OnInit, afterNextRender, inject, input, output, signal, viewChild } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ToastService } from '@core/shared/ui';
import { addDays } from '@features/health/domain/health-trend';
import { localDayId } from '@features/health/domain/local-day';
import { MEALS, type Meal } from '../../domain/meal-entry.entity';
import { suggestedMeal } from '../../domain/quick/suggested-meal';
import type { QuickAddResult } from '../../domain/quick/quick-add-result';
import { FREQUENT_WINDOW_DAYS } from '../../domain/quick/frequent-items';
import { ListFoodsUseCase } from '../../domain/use-cases/list-foods.use-case';
import { ListMealEntriesUseCase } from '../../domain/use-cases/list-meal-entries.use-case';
import { ListSavedPlatesUseCase } from '../../domain/use-cases/list-saved-plates.use-case';
import { QuickAddFoodUseCase } from '../../domain/use-cases/quick-add-food.use-case';
import { QUICK_WATER_ML, QuickAddWaterUseCase } from '../../domain/use-cases/quick-add-water.use-case';
import { QuickAddPlateUseCase } from '../../domain/use-cases/quick-add-plate.use-case';
import { SetFoodFavoriteUseCase } from '../../domain/use-cases/set-food-favorite.use-case';
import { SetSavedPlateFavoriteUseCase } from '../../domain/use-cases/set-saved-plate-favorite.use-case';
import { UndoQuickAddUseCase } from '../../domain/use-cases/undo-quick-add.use-case';
import { MEAL_LABELS } from '../format/meal-format';
import { formatGlasses, formatMl, formatQuantity } from '../format/nutrition-day-format';
import { quickTiles, type QuickTile, type QuickTiles } from '../format/quick-tiles';
import { quickAddProviders } from '../nutrition.routes';
import { QuickFoldComponent } from './quick-fold.component';
import type { TilePick } from './quick-tiles.component';
import { WaterCardComponent } from './water-card.component';

const UNDO_TOAST_MS = 7000;

/** Agregar rápido: un toque suma un alimento, un plato o un vaso de agua al día mostrado, con «Deshacer». */
@Component({
  selector: 'fg-quick-add',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, QuickFoldComponent, WaterCardComponent],
  providers: quickAddProviders,
  templateUrl: './quick-add.component.html',
})
export class QuickAddComponent implements OnInit {
  private readonly listFoods = inject(ListFoodsUseCase);
  private readonly listPlates = inject(ListSavedPlatesUseCase);
  private readonly listMeals = inject(ListMealEntriesUseCase);
  private readonly addFood = inject(QuickAddFoodUseCase);
  private readonly addPlate = inject(QuickAddPlateUseCase);
  private readonly addWater = inject(QuickAddWaterUseCase);
  private readonly undoAdd = inject(UndoQuickAddUseCase);
  private readonly setFoodFavorite = inject(SetFoodFavoriteUseCase);
  private readonly setPlateFavorite = inject(SetSavedPlateFavoriteUseCase);
  private readonly toast = inject(ToastService);
  private readonly injector = inject(Injector);
  private readonly momentSelect = viewChild<ElementRef<HTMLSelectElement>>('momentSelect');

  /** El día mostrado (AAAA-MM-DD) y cómo se lo nombra («Hoy», «Ayer»...). */
  readonly day = input.required<string>();
  readonly dayLabel = input.required<string>();
  /** El agua del día mostrado, en ml. */
  readonly waterMl = input.required<number>();
  /** Dentro de la tarjeta «Comidas» de Salud: el título es un nivel más abajo y no más grande que el de la tarjeta. */
  readonly embedded = input(false);
  /** Algo se agregó (con su momento) o se deshizo (`null`): la pantalla vuelve a leer el día. */
  readonly changed = output<{ readonly meal: Meal | null }>();

  protected readonly meals = MEALS;
  protected readonly labels = MEAL_LABELS;
  protected readonly suggested = suggestedMeal(new Date());
  protected readonly meal = new FormControl<Meal>(this.suggested, { nonNullable: true });
  protected readonly tiles = signal<QuickTiles | null>(null);
  protected readonly loadFailed = signal(false);
  protected readonly announcement = signal('');

  ngOnInit(): void {
    void this.load();
  }

  protected async pick({ tile, trigger }: TilePick): Promise<void> {
    const meal = this.meal.value;
    const day = this.day();
    const name = `${tile.name}${tile.grams === null ? '' : ` (${formatQuantity(tile.grams)} g)`}`;
    await this.run(trigger, meal, `Agregaste ${name} a ${MEAL_LABELS[meal]}.`, () =>
      tile.kind === 'food'
        ? this.addFood.execute({ foodId: tile.id, day, meal, grams: tile.grams ?? undefined })
        : this.addPlate.execute({ plateId: tile.id, day, meal }),
    );
  }

  protected async addGlass(trigger: HTMLElement): Promise<void> {
    const total = this.waterMl() + QUICK_WATER_ML;
    await this.run(trigger, null, `Agregaste un vaso de agua. ${this.dayLabel()}: ${formatGlasses(total, QUICK_WATER_ML)} (${formatMl(total)}).`,
      () => this.addWater.execute({ day: this.day() }));
  }

  protected async setFavorite({ tile, value }: { tile: QuickTile; value: boolean }): Promise<void> {
    try {
      await (tile.kind === 'food' ? this.setFoodFavorite.execute(tile.id, value) : this.setPlateFavorite.execute(tile.id, value));
      await this.load();
    } catch (error) {
      this.toast.error('No se pudo cambiar el favorito', error instanceof Error ? error.message : undefined);
    }
  }

  private async run(trigger: HTMLElement, meal: Meal | null, message: string, add: () => Promise<QuickAddResult>): Promise<void> {
    try {
      const result = await add();
      this.announcement.set(message);
      this.toast.show({
        title: message,
        kind: 'success',
        duration: UNDO_TOAST_MS,
        action: { label: 'Deshacer', handler: () => void this.undo(result, trigger) },
      });
      this.changed.emit({ meal });
      await this.load();
    } catch (error) {
      this.toast.error('No se pudo agregar', error instanceof Error ? error.message : undefined);
    }
  }

  /** Borra lo agregado; el foco vuelve a la tarjeta que se tocó, o al selector si ya no está. */
  private async undo(result: QuickAddResult, trigger: HTMLElement): Promise<void> {
    try {
      await this.undoAdd.execute(result);
      this.announcement.set('Deshecho.');
      this.changed.emit({ meal: null });
      await this.load();
      afterNextRender(() => (trigger.isConnected ? trigger : this.momentSelect()?.nativeElement)?.focus(), { injector: this.injector });
    } catch (error) {
      this.toast.error('No se pudo deshacer', error instanceof Error ? error.message : undefined);
    }
  }

  private async load(): Promise<void> {
    const today = localDayId(new Date());
    try {
      const [foods, plates, entries] = await Promise.all([
        this.listFoods.execute(), this.listPlates.execute(), this.listMeals.execute(addDays(today, 1 - FREQUENT_WINDOW_DAYS), today),
      ]);
      this.tiles.set(quickTiles(foods, plates, entries, today));
      this.loadFailed.set(false);
    } catch {
      this.loadFailed.set(true);
    }
  }
}
