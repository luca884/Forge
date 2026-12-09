import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { TargetRow } from '../format/day-targets-format';

const CIRCUMFERENCE = 301.6;

/** Las calorías del día: el anillo, lo que falta (o el exceso, con ícono y texto) y lo consumido de la meta. */
@Component({
  selector: 'fg-kcal-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="rounded-lg border bg-surface p-4" [class]="row().exceeded ? 'border-danger' : 'border-line'" data-metric>
      <div class="grid grid-cols-[112px_1fr] items-center gap-4 max-[340px]:grid-cols-1 max-[340px]:justify-items-center max-[340px]:text-center">
        <div class="relative size-28" aria-hidden="true">
          <svg class="-rotate-90" width="112" height="112" viewBox="0 0 112 112" fill="none" stroke-width="12" stroke-linecap="round">
            <circle class="stroke-empty" cx="56" cy="56" r="48" />
            <circle [class]="row().exceeded ? 'stroke-danger' : 'stroke-accent'" cx="56" cy="56" r="48"
              [attr.stroke-dasharray]="circumference" [attr.stroke-dashoffset]="offset()"
              style="transition: stroke-dashoffset .4s ease" />
          </svg>
          <div class="absolute inset-0 grid place-content-center text-center">
            <strong class="t-h2 text-ink">{{ row().used }}</strong>
            <span class="text-xs font-medium text-ink-2">kcal</span>
          </div>
        </div>
        <div>
          <p class="text-[13px] leading-[18px] text-ink-2" data-part="label">{{ row().label }}</p>
          <p class="t-h1 flex flex-wrap items-center gap-x-1 text-ink" [class.text-danger]="row().exceeded" data-part="balance">
            @if (row().exceeded) {
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 2 20h20L12 3Zm0 6v5m0 3v.01" /></svg>
              <span>+{{ row().amount }} <span class="t-body font-semibold">{{ row().unit }} de más</span></span>
            } @else if (row().amount === '') {
              <span>Meta cumplida</span>
            } @else {
              <span><span class="t-body font-semibold">Faltan</span> {{ row().amount }} <span class="t-body font-semibold">{{ row().unit }}</span></span>
            }
          </p>
          <p class="text-[13px] leading-[18px] text-ink-2"><span data-part="used">{{ row().used }}</span>&ngsp;<span data-part="goal">{{ row().goal }}</span></p>
        </div>
      </div>
      <ng-content />
    </div>
  `,
})
export class KcalCardComponent {
  readonly row = input.required<TargetRow>();

  protected readonly circumference = CIRCUMFERENCE;
  protected readonly offset = computed(() => CIRCUMFERENCE * (1 - this.row().percent / 100));
}
