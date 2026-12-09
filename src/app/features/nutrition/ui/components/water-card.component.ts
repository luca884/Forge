import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { QUICK_WATER_ML } from '../../domain/use-cases/quick-add-water.use-case';
import { formatGlasses, formatMl } from '../format/nutrition-day-format';

const DROPS = Array.from({ length: 8 }, (_, index) => index);

/** El agua del día mostrado y el botón de un vaso (250 ml), siempre a la vista. */
@Component({
  selector: 'fg-water-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 rounded-lg border border-line bg-surface p-4">
      <div>
        @if (embedded()) {
          <h4 class="text-sm font-semibold text-ink">Agua</h4>
        } @else {
          <h3 class="t-h3 text-ink">Agua</h3>
        }
        <p class="text-[13px] leading-[18px] text-ink-2">
          {{ dayLabel() }}: <strong class="text-ink">{{ glasses() }}</strong> · {{ ml() }}
        </p>
        <div class="mt-1 flex gap-1" aria-hidden="true">
          @for (drop of drops; track drop) {
            <i class="h-4 w-3 rounded-full border" [class]="drop < count() ? 'border-accent bg-accent' : 'border-ink-2 bg-empty'"></i>
          }
        </div>
      </div>
      <button type="button" #add (click)="glass.emit(add)"
        class="inline-flex min-h-11 items-center justify-center rounded-[10px] border border-accent bg-accent px-4 font-semibold text-accent-on">
        + Vaso {{ glassMl }} ml
      </button>
    </div>
  `,
})
export class WaterCardComponent {
  readonly waterMl = input.required<number>();
  readonly dayLabel = input.required<string>();
  /** Dentro de la tarjeta «Comidas» de Salud: un nivel más abajo y no más grande que el título de su sección. */
  readonly embedded = input(false);
  /** Se tocó el botón; lleva el botón para devolverle el foco al deshacer. */
  readonly glass = output<HTMLElement>();

  protected readonly glassMl = QUICK_WATER_ML;
  protected readonly drops = DROPS;
  protected readonly count = computed(() => Math.round(this.waterMl() / QUICK_WATER_ML));
  protected readonly glasses = computed(() => formatGlasses(this.waterMl(), QUICK_WATER_ML));
  protected readonly ml = computed(() => formatMl(this.waterMl()));
}
