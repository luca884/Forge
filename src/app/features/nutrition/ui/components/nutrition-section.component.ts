import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FgButtonComponent, FgPageHeaderComponent } from '@core/shared/ui';
import { isDayId } from '@features/health/domain/health-day.entity';
import { addDays } from '@features/health/domain/health-trend';
import { localDayId } from '@features/health/domain/local-day';
import { GetHealthDayUseCase } from '@features/health/domain/use-cases/get-health-day.use-case';
import { formatKcal } from '@features/health/ui/format/health-format';
import { UpNavigationService } from '@shell/navigation/up-navigation.service';
import { MEALS, totalNutrients, type Meal, type MealEntry, type Nutrients } from '../../domain/meal-entry.entity';
import { suggestedMeal } from '../../domain/quick/suggested-meal';
import { ListMealEntriesUseCase } from '../../domain/use-cases/list-meal-entries.use-case';
import { DayMealsComponent } from './day-meals.component';
import { DayTargetsComponent } from './day-targets.component';
import { QuickAddComponent } from './quick-add.component';
import { formatConsumedHeading, formatMealDay, formatMl } from '../format/nutrition-day-format';
import { nutritionDayQuery } from '../nutrition-day-query';
import { waterReadProviders } from '../nutrition.routes';
import { ListWaterEntriesUseCase } from '../../domain/use-cases/list-water-entries.use-case';

interface DaySummary {
  readonly totals: Nutrients;
  readonly burned: string;
  readonly waterMl: number;
  readonly groups: readonly { meal: Meal; entries: MealEntry[] }[];
}

/** Cuánto queda resaltado el momento al que se agregó algo. */
const HIGHLIGHT_MS = 1600;

@Component({
  selector: 'fg-nutrition-section',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DayMealsComponent, DayTargetsComponent, QuickAddComponent, FgButtonComponent, FgPageHeaderComponent, RouterLink],
  providers: waterReadProviders,
  templateUrl: './nutrition-section.component.html',
})
export class NutritionSectionComponent implements OnInit {
  private readonly list = inject(ListMealEntriesUseCase);
  private readonly getHealthDay = inject(GetHealthDayUseCase);
  private readonly listWater = inject(ListWaterEntriesUseCase);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly navigation = inject(UpNavigationService);
  private loadId = 0;

  readonly pageHeading = input(false);

  protected readonly today = localDayId(new Date());
  protected readonly day = signal(this.today);
  protected readonly dayQuery = computed(() => nutritionDayQuery(this.day(), this.today));
  protected readonly dayLabel = computed(() => formatMealDay(this.day(), this.today));
  protected readonly consumedHeading = computed(() => formatConsumedHeading(this.day(), this.today));
  protected readonly suggested = computed(() => (this.day() === this.today ? suggestedMeal(new Date()) : null));
  protected readonly result = signal<DaySummary | 'error' | null>(null);
  protected readonly highlight = signal<Meal | null>(null);
  protected readonly water = formatMl;
  private highlightTimer: ReturnType<typeof setTimeout> | undefined;

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => clearTimeout(this.highlightTimer));
    if (!this.pageHeading()) {
      void this.loadDay(this.today);
      return;
    }
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const day = params.get('day');
      void this.loadDay(day !== null && isDayId(day) && day <= this.today ? day : this.today);
    });
  }

  protected back(): Promise<boolean> {
    return this.navigation.up();
  }

  protected moveDay(offset: -1 | 1): void {
    const day = addDays(this.day(), offset);
    if (day > this.today) return;
    if (this.pageHeading()) {
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { day: nutritionDayQuery(day, this.today) },
        replaceUrl: true,
      });
    } else {
      void this.loadDay(day);
    }
  }

  /** Agregar o deshacer rápido: se vuelve a leer el día sin vaciar la pantalla y se resalta el momento. */
  protected async onQuickChange({ meal }: { meal: Meal | null }): Promise<void> {
    await this.loadDay(this.day(), true);
    clearTimeout(this.highlightTimer);
    this.highlight.set(meal);
    if (meal !== null) this.highlightTimer = setTimeout(() => this.highlight.set(null), HIGHLIGHT_MS);
  }

  private async loadDay(day: string, quiet = false): Promise<void> {
    this.day.set(day);
    const id = ++this.loadId;
    if (!quiet) this.result.set(null);
    try {
      const [entries, healthDay, water] = await Promise.all([
        this.list.execute(day, day), this.getHealthDay.execute(day), this.listWater.execute(day),
      ]);
      if (id !== this.loadId) return;
      this.result.set({
        totals: totalNutrients(entries),
        burned: formatKcal(healthDay?.caloriesKcal ?? null),
        waterMl: water.totalMl,
        groups: MEALS.map((meal) => ({ meal, entries: entries.filter((entry) => entry.meal === meal) })),
      });
    } catch {
      if (id === this.loadId) this.result.set('error');
    }
  }
}
