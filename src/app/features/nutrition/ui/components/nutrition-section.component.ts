import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FgButtonComponent, FgCardComponent, FgPageHeaderComponent } from '@core/shared/ui';
import { isDayId } from '@features/health/domain/health-day.entity';
import { addDays } from '@features/health/domain/health-trend';
import { localDayId } from '@features/health/domain/local-day';
import { GetHealthDayUseCase } from '@features/health/domain/use-cases/get-health-day.use-case';
import { formatKcal } from '@features/health/ui/format/health-format';
import { UpNavigationService } from '@shell/navigation/up-navigation.service';
import { MEALS, totalNutrients, type Meal, type MealEntry, type Nutrients } from '../../domain/meal-entry.entity';
import { ListMealEntriesUseCase } from '../../domain/use-cases/list-meal-entries.use-case';
import { DayTargetsComponent } from './day-targets.component';
import { MEAL_LABELS } from '../format/meal-format';
import { formatConsumed, formatMealDay, formatMealRow } from '../format/nutrition-day-format';
import { nutritionDayQuery } from '../nutrition-day-query';

interface DaySummary {
  readonly totals: Nutrients;
  readonly consumed: string;
  readonly burned: string;
  readonly groups: readonly { meal: Meal; entries: MealEntry[] }[];
}

@Component({
  selector: 'fg-nutrition-section',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DayTargetsComponent, FgButtonComponent, FgCardComponent, FgPageHeaderComponent, RouterLink],
  templateUrl: './nutrition-section.component.html',
})
export class NutritionSectionComponent implements OnInit {
  private readonly list = inject(ListMealEntriesUseCase);
  private readonly getHealthDay = inject(GetHealthDayUseCase);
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
  protected readonly result = signal<DaySummary | 'error' | null>(null);
  protected readonly mealLabel = MEAL_LABELS;
  protected readonly mealRow = formatMealRow;

  ngOnInit(): void {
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

  private async loadDay(day: string): Promise<void> {
    this.day.set(day);
    const id = ++this.loadId;
    this.result.set(null);
    try {
      const [entries, healthDay] = await Promise.all([this.list.execute(day, day), this.getHealthDay.execute(day)]);
      if (id !== this.loadId) return;
      const totals = totalNutrients(entries);
      this.result.set({
        totals,
        consumed: formatConsumed(totals),
        burned: formatKcal(healthDay?.caloriesKcal ?? null),
        groups: MEALS.map((meal) => ({ meal, entries: entries.filter((entry) => entry.meal === meal) }))
          .filter((group) => group.entries.length > 0),
      });
    } catch {
      if (id === this.loadId) this.result.set('error');
    }
  }
}
