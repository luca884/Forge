import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { addDays } from '../../domain/health-trend';
import { formatDayShort } from '../format/body-format';
import { barGeometry, lineGeometry, valueDomain, type Point } from './trend-geometry';

const WIDTH = 300;
const HEIGHT = 80;

const toPoints = (points: Point[]): string => points.map(({ x, y }) => `${x},${y}`).join(' ');

/** Gráfico mínimo de una serie diaria en SVG, sin librerías: barras o línea. Los ejes van en HTML: el SVG se estira. */
@Component({
  selector: 'fg-trend-chart',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mt-2">
      <div class="flex">
        <!-- Columna de ancho fijo: así los gráficos de todas las tarjetas arrancan en el mismo x. -->
        <div data-testid="trend-y-column" class="w-14 shrink-0 whitespace-nowrap pr-1 text-right text-xs tabular-nums text-ink-2">
          @if (yLabels(); as ys) {
            <div data-testid="trend-y-axis" [class]="yAxisClass()">
              @for (y of ys; track $index) {
                <span class="leading-none">{{ y }}</span>
              }
            </div>
          }
        </div>
        <div class="min-w-0 flex-1">
          <svg
            role="img"
            [attr.aria-label]="label()"
            [attr.viewBox]="'0 0 ' + width + ' ' + height"
            preserveAspectRatio="none"
            class="block h-20 w-full text-accent"
          >
            <line x1="0" [attr.y1]="height" [attr.x2]="width" [attr.y2]="height" stroke="currentColor" stroke-opacity="0.25" />
            @if (kind() === 'bars') {
              @for (bar of bars(); track $index) {
                @if (bar) {
                  <rect [attr.x]="bar.x" [attr.y]="bar.y" [attr.width]="bar.width" [attr.height]="bar.height" rx="1" fill="currentColor" />
                }
              }
            } @else {
              @for (segment of line().segments; track $index) {
                @if (segment.length > 1) {
                  <polyline [attr.points]="points(segment)" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke" />
                }
              }
              @for (dot of line().dots; track $index) {
                <circle [attr.cx]="dot.x" [attr.cy]="dot.y" r="2.5" fill="currentColor" />
              }
            }
          </svg>
        </div>
      </div>
      @if (days(); as ds) {
        <!-- Mismo ancho que la columna de valores: las fechas quedan debajo del gráfico. -->
        <div data-testid="trend-x-axis" class="mt-1 ml-14 flex justify-between text-xs text-ink-2">
          @for (d of ds; track $index) {
            <span>{{ d }}</span>
          }
        </div>
      }
    </div>
  `,
})
export class FgTrendChartComponent {
  readonly values = input.required<readonly (number | null)[]>();
  readonly kind = input<'bars' | 'line'>('bars');
  readonly label = input.required<string>();
  /** Solo para `line`: une los días con dato en vez de cortar la línea en los días vacíos. */
  readonly connectGaps = input(false);
  /** Día (AAAA-MM-DD) del primer valor: con él se rotulan el primer, el del medio y el último día. */
  readonly startDay = input<string>();
  /** Cómo se escribe un valor del eje vertical, con su unidad. */
  readonly formatValue = input<(value: number) => string>((value) => String(value));

  protected readonly width = WIDTH;
  protected readonly height = HEIGHT;
  protected readonly points = toPoints;
  protected readonly bars = computed(() => barGeometry(this.values(), WIDTH, HEIGHT, this.values().length > 14 ? 1 : 4));
  protected readonly line = computed(() => lineGeometry(this.values(), WIDTH, HEIGHT, 6, this.connectGaps()));

  /**
   * Los rótulos van centrados en los extremos dibujados. La línea deja 6px de margen arriba y abajo
   * (la mitad del alto del rótulo), así que alcanza con h-20. Las barras tocan el borde de arriba y la
   * base: la columna se agranda 12px y se sube 6px (se asoma sobre el espacio de arriba).
   */
  protected readonly yAxisClass = computed(() => {
    const bars = this.kind() === 'bars';
    const labels = this.yLabels()?.length ?? 0;
    const place = labels > 1 ? 'justify-between' : bars ? 'justify-end' : 'justify-center';
    return `flex flex-col ${bars ? '-my-1.5 h-[5.75rem]' : 'h-20'} ${place}`;
  });

  /** Arriba el máximo y abajo el mínimo del rango dibujado; uno solo si coinciden; nada sin datos. */
  protected readonly yLabels = computed(() => {
    const domain = valueDomain(this.values(), this.kind());
    if (domain === null) return null;
    const format = this.formatValue();
    return domain.min === domain.max ? [format(domain.max)] : [format(domain.max), format(domain.min)];
  });

  /** Primer, del medio y último día del período, sin repetir cuando hay menos de tres. */
  protected readonly days = computed(() => {
    const start = this.startDay();
    const last = this.values().length - 1;
    if (start === undefined || last < 0) return null;
    const indexes = [...new Set([0, Math.floor(last / 2), last])];
    return indexes.map((i) => formatDayShort(addDays(start, i)));
  });
}
