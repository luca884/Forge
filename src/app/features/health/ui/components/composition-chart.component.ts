import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { FgCardComponent } from '@core/shared/ui';
import type { CompositionReport } from '../../domain/composition-report.entity';
import { addDays } from '../../domain/health-trend';
import { formatMassKg } from '../format/composition-format';
import { FgTrendChartComponent } from './trend-chart.component';

const DAY_MS = 86_400_000;
const dayNumber = (id: string): number => Date.parse(`${id}T00:00:00Z`) / DAY_MS;

const SERIES = [
  { title: 'Masa adiposa', field: 'adiposeKg' },
  { title: 'Masa muscular', field: 'muscleKg' },
] as const;

/** Masa adiposa y masa muscular en kg, cada informe en su día; la línea une los informes. */
@Component({
  selector: 'fg-composition-chart',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FgCardComponent, FgTrendChartComponent],
  template: `
    @for (series of series(); track series.title) {
      <fg-card>
        <h3 class="text-sm font-medium text-ink">{{ series.title }} (kg)</h3>
        <fg-trend-chart
          [values]="series.values"
          kind="line"
          [connectGaps]="true"
          [startDay]="startDay()"
          [formatValue]="formatKg"
          [label]="series.title + ' (kg) por informe'"
        />
      </fg-card>
    }
  `,
})
export class CompositionChartComponent {
  readonly reports = input.required<readonly CompositionReport[]>();

  protected readonly formatKg = formatMassKg;
  private readonly ids = computed(() => this.reports().map((r) => r.id).sort());
  protected readonly startDay = computed(() => this.ids()[0]);

  /** Un lugar por día desde el primer informe hasta el último: null donde no hay informe. */
  protected readonly series = computed(() => {
    const first = this.ids()[0];
    const last = this.ids().at(-1);
    if (first === undefined || last === undefined) return [];
    const length = dayNumber(last) - dayNumber(first) + 1;
    const dayIds = Array.from({ length }, (_, i) => addDays(first, i));
    return SERIES.map(({ title, field }) => {
      const byDay = new Map(this.reports().map((r) => [r.id, r[field]]));
      return { title, values: dayIds.map((id) => byDay.get(id) ?? null) };
    });
  });
}
