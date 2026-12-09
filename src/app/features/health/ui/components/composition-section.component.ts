import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FgButtonComponent, FgCardComponent } from '@core/shared/ui';
import { compositionDifference, compositionPercentages } from '../../domain/composition/composition';
import type { CompositionReport } from '../../domain/composition-report.entity';
import { ListCompositionReportsUseCase } from '../../domain/use-cases/list-composition-reports.use-case';
import { formatMassKg, formatReportDate } from '../format/composition-format';
import { CompositionChartComponent } from './composition-chart.component';
import { CompositionLatestComponent } from './composition-latest.component';

/**
 * Informes de composición corporal cargados a mano (odd/tasks/composicion.md S1, S2.1-S2.3): el último
 * informe con su diferencia, el gráfico de adiposa y muscular, y la lista para editarlos.
 */
@Component({
  selector: 'fg-composition-section',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CompositionChartComponent, CompositionLatestComponent, FgButtonComponent, FgCardComponent, RouterLink],
  template: `
    <section class="flex flex-col gap-3" aria-labelledby="composition-title">
      <fg-card>
        <div class="flex items-center justify-between gap-2">
          <h2 id="composition-title" class="font-semibold text-ink">Composición</h2>
          @if (reports().length > 0) {
            <button type="button" fg-button size="sm" variant="primary" (click)="onNew()">Cargar informe</button>
          }
        </div>

        @if (loadError()) {
          <p role="alert" class="mt-2 text-sm text-danger">No se pudieron cargar los informes de composición.</p>
        } @else if (loaded()) {
          @if (latest(); as latest) {
            <fg-composition-latest [report]="latest.report" [difference]="latest.difference" [previousId]="latest.previousId" />
            <div class="mt-3 border-t border-line">
              <h3 class="pt-2 text-sm font-medium text-ink">Informes cargados</h3>
              <ul class="divide-y divide-line">
                @for (report of newestFirst(); track report.id) {
                  <li>
                    <a class="flex justify-between py-2 text-sm text-ink" [routerLink]="['/health', 'composition', report.id, 'edit']">
                      <time class="font-medium underline" [attr.datetime]="report.id">{{ date(report.id) }}</time>
                      <span class="font-mono text-ink-2">{{ total(report) }}</span>
                    </a>
                  </li>
                }
              </ul>
            </div>
          } @else {
            <p class="mt-2 text-sm text-ink-2">Todavía no cargaste ningún informe de composición.</p>
            <button type="button" fg-button size="sm" variant="primary" class="mt-3" (click)="onNew()">Cargar primer informe</button>
          }
        }
      </fg-card>

      @if (reports().length > 0) {
        <fg-composition-chart [reports]="reports()" />
      }
    </section>
  `,
})
export class CompositionSectionComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly list = inject(ListCompositionReportsUseCase);

  protected readonly reports = signal<readonly CompositionReport[]>([]);
  protected readonly loaded = signal(false);
  protected readonly loadError = signal(false);
  protected readonly date = formatReportDate;
  private readonly oldestFirst = computed(() => [...this.reports()].sort((a, b) => a.id.localeCompare(b.id)));
  protected readonly newestFirst = computed(() => [...this.oldestFirst()].reverse());

  /** El informe más reciente y cómo cambió respecto del anterior; null sin informes. */
  protected readonly latest = computed(() => {
    const sorted = this.oldestFirst();
    const report = sorted.at(-1);
    if (report === undefined) return null;
    const dated = sorted.map((r) => ({ ...r, date: r.id }));
    return { report, difference: compositionDifference(dated, report.id), previousId: sorted.at(-2)?.id ?? null };
  });

  ngOnInit(): void {
    void this.load();
  }

  protected total(report: CompositionReport): string {
    return formatMassKg(compositionPercentages(report).totalKg);
  }

  protected onNew(): void {
    void this.router.navigate(['/health', 'composition', 'new']);
  }

  private async load(): Promise<void> {
    try {
      this.reports.set(await this.list.execute());
      this.loadError.set(false);
      this.loaded.set(true);
    } catch {
      this.loadError.set(true);
    }
  }
}
