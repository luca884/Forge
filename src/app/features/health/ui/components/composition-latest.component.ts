import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { compositionPercentages, type CompositionMasses } from '../../domain/composition/composition';
import type { CompositionReport } from '../../domain/composition-report.entity';
import { MASS_ROWS, formatMassChange, formatMassKg, formatMassPercent, formatReportDate, formatSkinfolds } from '../format/composition-format';

/** El informe más reciente: cada masa en kg y %, el total, los pliegues y la diferencia con el anterior. */
@Component({
  selector: 'fg-composition-latest',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="mt-1 text-xs text-ink-2">Último informe: {{ date() }}</p>
    @if (previousDate(); as previous) {
      <p class="text-xs text-ink-2">Diferencia con el informe anterior ({{ previous }})</p>
    }
    <dl class="mt-2 text-sm">
      @for (row of rows(); track row.label) {
        <div class="flex items-baseline justify-between gap-3 border-t border-line py-2">
          <dt class="text-ink-2">{{ row.label }}</dt>
          <dd class="text-right font-mono text-ink">
            {{ row.kg }} · {{ row.percent }}
            @if (row.change) {
              <span class="block text-xs text-ink-2">{{ row.change }}</span>
            }
          </dd>
        </div>
      }
      <div class="flex items-baseline justify-between gap-3 border-t border-line py-2">
        <dt class="text-ink-2">Total</dt>
        <dd class="font-mono text-ink">{{ total() }}</dd>
      </div>
      @if (skinfolds(); as sum) {
        <div class="flex items-baseline justify-between gap-3 border-t border-line py-2">
          <dt class="text-ink-2">Suma de 6 pliegues</dt>
          <dd class="font-mono text-ink">{{ sum }}</dd>
        </div>
      }
    </dl>
  `,
})
export class CompositionLatestComponent {
  readonly report = input.required<CompositionReport>();
  /** Diferencia en kg con el informe anterior; null si es el primero. */
  readonly difference = input.required<CompositionMasses | null>();
  /** Fecha del informe anterior (AAAA-MM-DD), para rotular la diferencia. */
  readonly previousId = input<string | null>(null);

  protected readonly date = computed(() => formatReportDate(this.report().id));
  protected readonly previousDate = computed(() => {
    const id = this.previousId();
    return this.difference() === null || id === null ? null : formatReportDate(id);
  });
  protected readonly total = computed(() => formatMassKg(compositionPercentages(this.report()).totalKg));
  protected readonly skinfolds = computed(() => {
    const sum = this.report().sumSixSkinfoldsMm;
    return sum === null ? null : formatSkinfolds(sum);
  });
  protected readonly rows = computed(() => {
    const report = this.report();
    const percentages = compositionPercentages(report);
    const difference = this.difference();
    return MASS_ROWS.map((row) => ({
      label: row.label,
      kg: formatMassKg(report[row.kg]),
      percent: formatMassPercent(percentages[row.pct]),
      change: difference === null ? null : formatMassChange(difference[row.kg]),
    }));
  });
}
