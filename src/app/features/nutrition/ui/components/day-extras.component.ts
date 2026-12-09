import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Lo que no depende de las metas: las calorías quemadas (Health Connect) y el agua del día. */
@Component({
  selector: 'fg-day-extras',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dl class="mt-3 grid gap-2 border-t border-line pt-3 text-[13px] leading-[18px]">
      <div class="flex items-center justify-between gap-2">
        <dt class="text-ink">Calorías quemadas <span class="text-ink-2">(Health Connect)</span></dt>
        <dd class="font-semibold text-ink">{{ burned() }}</dd>
      </div>
      <div class="flex items-center justify-between gap-2">
        <dt class="text-ink">Agua</dt>
        <dd class="font-semibold text-ink">{{ water() }}</dd>
      </div>
    </dl>
  `,
})
export class DayExtrasComponent {
  readonly burned = input.required<string>();
  readonly water = input.required<string>();
}
