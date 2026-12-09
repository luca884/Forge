import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { TargetRow } from '../format/day-targets-format';

/** Un macro del día en una tarjeta: lo consumido, de la meta, la barra y lo que falta (o el exceso, con ícono y texto). */
@Component({
  selector: 'fg-macro-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="text-[13px] leading-[18px] text-ink-2" data-part="label">{{ row().label }}</span>
    <span class="t-h2" [class]="row().exceeded ? 'text-danger' : 'text-ink'">
      <span data-part="used">{{ row().used }}</span>&ngsp;<small class="text-[13px] font-medium">{{ row().unit }}</small>
    </span>
    <span class="text-xs font-medium text-ink-2" data-part="goal">{{ row().goal }}</span>
    <span class="my-1 block h-2 overflow-hidden rounded-full bg-empty" aria-hidden="true">
      <i class="block h-full rounded-full" [class]="row().exceeded ? 'bg-danger' : 'bg-accent'" [style.width.%]="row().percent"></i>
    </span>
    <span class="flex items-start gap-1 text-[13px] font-semibold leading-[18px]" [class]="row().exceeded ? 'text-danger' : 'text-ink'" data-part="balance">
      @if (row().exceeded) {
        <svg aria-hidden="true" class="mt-px" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 2 20h20L12 3Zm0 6v5m0 3v.01" /></svg>
      }
      <span>{{ row().balance }}</span>
    </span>
  `,
  host: {
    role: 'listitem',
    '[class]': 'hostClasses()',
    'data-metric': '',
  },
})
export class MacroCardComponent {
  readonly row = input.required<TargetRow>();

  protected readonly hostClasses = computed(
    () => `grid content-start gap-1 rounded-lg border bg-surface p-3 ${this.row().exceeded ? 'border-danger' : 'border-line'}`,
  );
}
