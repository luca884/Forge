import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { UserPreferencesService } from '@core/profile/user-preferences.service';
import { FgButtonComponent, FgCardComponent } from '@core/shared/ui';
import type { BodyEntry, BodyMeasurement } from '../../domain/body-entry.entity';
import { addDays } from '../../domain/health-trend';
import { localDayId } from '../../domain/local-day';
import { GetLatestBodyEntryUseCase } from '../../domain/use-cases/get-latest-body-entry.use-case';
import { ListBodyEntriesUseCase } from '../../domain/use-cases/list-body-entries.use-case';
import { formatBodyWeight, formatCm, formatDayShort, formatWeightChange, formatWeightValue, kgToWeight } from '../format/body-format';
import { FgTrendChartComponent } from './trend-chart.component';

const MEASUREMENTS: readonly { field: BodyMeasurement; label: string }[] = [
  { field: 'waistCm', label: 'Cintura' },
  { field: 'hipCm', label: 'Cadera' },
  { field: 'chestCm', label: 'Pecho' },
  { field: 'armCm', label: 'Brazo' },
  { field: 'thighCm', label: 'Muslo' },
  { field: 'calfCm', label: 'Gemelo' },
];

interface BodyData {
  readonly latest: BodyEntry | null;
  /** Primer día del período (el de `days[0]`). */
  readonly from: string;
  /** Un lugar por día del período, del más viejo a hoy; null si ese día no tiene registro. */
  readonly days: readonly (BodyEntry | null)[];
}

/**
 * Peso y medidas cargados a mano (odd/tasks/peso-cuerpo.md S1, S4): el último registro, accesos para
 * cargar o editar, y la evolución en el mismo período que la tendencia de la pantalla Salud.
 * The history is independent of that period.
 */
@Component({
  selector: 'fg-body-section',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FgButtonComponent, FgCardComponent, FgTrendChartComponent, RouterLink],
  template: `
    <section class="flex flex-col gap-3" aria-labelledby="body-title">
      <fg-card>
        <div class="flex items-center justify-between gap-2">
          <h2 id="body-title" class="font-semibold text-ink">Cuerpo</h2>
          <div class="flex gap-2">
            @if (data()?.latest; as latest) {
              <button type="button" fg-button size="sm" variant="secondary" (click)="onEdit(latest.id)">Editar</button>
            }
            <button type="button" fg-button size="sm" variant="primary" (click)="onNew()">Cargar registro</button>
          </div>
        </div>

        @if (loadError()) {
          <p role="alert" class="mt-2 text-sm text-danger">No se pudo cargar el peso y las medidas.</p>
        } @else if (data()) {
          @if (data()?.latest; as latest) {
            <p class="mt-1 text-xs text-ink-2">Último registro: {{ day(latest.id) }}</p>
            <dl class="mt-2 grid grid-cols-2 gap-x-3 gap-y-3 text-sm">
              @if (latest.weightKg !== null) {
                <div>
                  <dt class="text-xs text-ink-2">Peso</dt>
                  <dd class="font-mono text-ink">{{ weight(latest.weightKg) }}</dd>
                </div>
              }
              @for (m of measurementsOf(latest); track m.label) {
                <div>
                  <dt class="text-xs text-ink-2">{{ m.label }}</dt>
                  <dd class="font-mono text-ink">{{ m.value }}</dd>
                </div>
              }
            </dl>
            <details #historyDetails class="mt-3 border-t border-line" (toggle)="onHistoryToggle(historyDetails.open)">
              <summary class="cursor-pointer py-2 text-sm font-medium text-ink">Historial de registros</summary>
              @if (history(); as entries) {
                <ul class="divide-y divide-line">
                  @for (entry of entries; track entry.id) {
                    <li>
                      <a class="block py-2 text-sm text-ink" [routerLink]="['/health', 'body', entry.id, 'edit']">
                        <time class="font-medium underline" [attr.datetime]="entry.id">{{ day(entry.id) }} {{ entry.id.slice(0, 4) }}</time>
                        @if (entry.weightKg !== null) {
                          <span class="block text-xs text-ink-2">Peso: {{ weight(entry.weightKg) }}</span>
                        }
                        @for (m of measurementsOf(entry); track m.label) {
                          <span class="block text-xs text-ink-2">{{ m.label }}: {{ m.value }}</span>
                        }
                      </a>
                    </li>
                  } @empty {
                    <li class="text-sm text-ink-2">No hay registros guardados.</li>
                  }
                </ul>
              } @else if (historyError()) {
                <p role="alert" class="text-sm text-danger">No se pudo cargar el historial. Cerralo y volvé a abrirlo para reintentar.</p>
              } @else {
                <p role="status" class="text-sm text-ink-2">Cargando historial…</p>
              }
            </details>
          } @else {
            <p class="mt-2 text-sm text-ink-2">Todavía no cargaste tu peso ni tus medidas.</p>
          }
        }
      </fg-card>

      @for (series of trend(); track series.title) {
        <fg-card>
          <h3 class="text-sm font-medium text-ink">{{ series.title }}</h3>
          @if (series.note) {
            <p class="text-xs text-ink-2">{{ series.note }}</p>
          }
          <fg-trend-chart [values]="series.values" kind="line" [connectGaps]="true" [startDay]="series.startDay" [formatValue]="series.format" [label]="series.title + ' por día, últimos ' + range() + ' días'" />
        </fg-card>
      }
    </section>
  `,
})
export class BodySectionComponent {
  private readonly router = inject(Router);
  private readonly prefs = inject(UserPreferencesService);
  private readonly getLatest = inject(GetLatestBodyEntryUseCase);
  private readonly list = inject(ListBodyEntriesUseCase);

  /** Días del período, el mismo que eligió la tendencia de Salud. */
  readonly range = input.required<7 | 30>();

  protected readonly data = signal<BodyData | null>(null);
  protected readonly loadError = signal(false);
  protected readonly history = signal<readonly BodyEntry[] | null>(null);
  protected readonly historyError = signal(false);
  protected readonly day = formatDayShort;
  private historyLoading = false;

  /** Una serie por medida con al menos un dato en el período; el peso va en la unidad del perfil. */
  protected readonly trend = computed(() => {
    const body = this.data();
    if (body === null) return [];
    const unit = this.prefs.unit();
    const weights = body.days.map((d) => (d?.weightKg == null ? null : d.weightKg));
    const series: { title: string; note: string | null; values: (number | null)[]; startDay: string; format: (value: number) => string }[] = [];
    if (weights.some((w) => w !== null)) {
      const known = weights.filter((w): w is number => w !== null);
      const note = known.length > 1 ? `Cambio en el período: ${formatWeightChange(known[known.length - 1]! - known[0]!, unit)}` : null;
      series.push({
        title: 'Peso',
        note,
        values: weights.map((w) => (w === null ? null : kgToWeight(w, unit))),
        startDay: body.from,
        format: (value) => formatWeightValue(value, unit),
      });
    }
    for (const m of MEASUREMENTS) {
      const values = body.days.map((d) => d?.[m.field] ?? null);
      if (values.some((v) => v !== null)) series.push({ title: m.label, note: null, values, startDay: body.from, format: formatCm });
    }
    return series;
  });

  constructor() {
    effect(() => {
      const range = this.range();
      untracked(() => void this.load(range));
    });
  }

  protected weight(kg: number): string {
    return formatBodyWeight(kg, this.prefs.unit());
  }

  protected measurementsOf(entry: BodyEntry): { label: string; value: string }[] {
    return MEASUREMENTS.filter((m) => entry[m.field] !== null).map((m) => ({ label: m.label, value: formatCm(entry[m.field]) }));
  }

  protected onNew(): void {
    void this.router.navigate(['/health', 'body', 'new']);
  }

  protected onEdit(id: string): void {
    void this.router.navigate(['/health', 'body', id, 'edit']);
  }

  protected async onHistoryToggle(open: boolean): Promise<void> {
    if (!open || this.historyLoading || this.history() !== null) return;
    this.historyLoading = true;
    this.historyError.set(false);
    try {
      // Include the entire four-digit day-key range, independent of the chart period.
      const entries = await this.list.execute('0000-01-01', '9999-12-31');
      this.history.set([...entries].reverse());
    } catch {
      this.historyError.set(true);
    } finally {
      this.historyLoading = false;
    }
  }

  private async load(range: 7 | 30): Promise<void> {
    const today = localDayId(new Date());
    const from = addDays(today, -(range - 1));
    try {
      await this.prefs.loadOnce();
      const [latest, entries] = await Promise.all([this.getLatest.execute(), this.list.execute(from, today)]);
      if (range !== this.range()) return; // llegó tarde: ya se eligió otro período
      const byDay = new Map(entries.map((e) => [e.id, e]));
      const days = Array.from({ length: range }, (_, i) => byDay.get(addDays(from, i)) ?? null);
      this.data.set({ latest, from, days });
      this.loadError.set(false);
    } catch {
      this.loadError.set(true);
    }
  }
}
