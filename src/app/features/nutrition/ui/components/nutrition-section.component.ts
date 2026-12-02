import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FgButtonComponent, FgCardComponent, FgPageHeaderComponent } from '@core/shared/ui';
import { addDays } from '@features/health/domain/health-trend';
import { localDayId } from '@features/health/domain/local-day';
import { GetHealthDayUseCase } from '@features/health/domain/use-cases/get-health-day.use-case';
import { formatKcal } from '@features/health/ui/format/health-format';
import { MEALS, totalNutrients, type Meal, type MealEntry } from '../../domain/meal-entry.entity';
import { ListMealEntriesUseCase } from '../../domain/use-cases/list-meal-entries.use-case';
import { MEAL_LABELS } from '../format/meal-format';
import { formatConsumed, formatMealDay, formatMealRow } from '../format/nutrition-day-format';

interface DaySummary {
  readonly consumed: string;
  readonly burned: string;
  readonly groups: readonly { meal: Meal; entries: MealEntry[] }[];
}

@Component({
  selector: 'fg-nutrition-section',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FgButtonComponent, FgCardComponent, FgPageHeaderComponent, RouterLink],
  templateUrl: './nutrition-section.component.html',
})
export class NutritionSectionComponent implements OnInit {
  private readonly list = inject(ListMealEntriesUseCase);
  private readonly getHealthDay = inject(GetHealthDayUseCase);
  private readonly router = inject(Router);
  private loadId = 0;

  readonly pageHeading = input(false);

  protected readonly today = localDayId(new Date());
  protected readonly day = signal(this.today);
  protected readonly dayLabel = computed(() => formatMealDay(this.day(), this.today));
  protected readonly result = signal<DaySummary | 'error' | null>(null);
  protected readonly mealLabel = MEAL_LABELS;
  protected readonly mealRow = formatMealRow;

  ngOnInit(): void {
    void this.loadDay(this.day());
  }

  protected back(): Promise<boolean> {
    return this.router.navigate(['/']);
  }

  protected moveDay(offset: -1 | 1): void {
    const day = addDays(this.day(), offset);
    if (day > this.today) return;
    this.day.set(day);
    void this.loadDay(day);
  }

  private async loadDay(day: string): Promise<void> {
    const id = ++this.loadId;
    this.result.set(null);
    try {
      const [entries, healthDay] = await Promise.all([this.list.execute(day, day), this.getHealthDay.execute(day)]);
      if (id !== this.loadId) return;
      this.result.set({
        consumed: formatConsumed(totalNutrients(entries)),
        burned: formatKcal(healthDay?.caloriesKcal ?? null),
        groups: MEALS.map((meal) => ({ meal, entries: entries.filter((entry) => entry.meal === meal) }))
          .filter((group) => group.entries.length > 0),
      });
    } catch {
      if (id === this.loadId) this.result.set('error');
    }
  }
}
