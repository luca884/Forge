import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

const BASE = 'grid motion-reduce:[transition:none]';
const OPEN = 'grid-rows-[1fr] [transition:grid-template-rows_.25s_ease]';
const CLOSED = 'grid-rows-[0fr] invisible [transition:grid-template-rows_.25s_ease,visibility_0s_linear_.25s]';

/**
 * El cuerpo plegable de un acordeón. Plegado queda fuera del orden de tabulación y de lectura
 * (`invisible` + `inert`) pero en el DOM, para animar la altura; con «reducir movimiento» no anima.
 */
@Component({
  selector: 'fg-collapse-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="min-h-0 overflow-hidden"><ng-content /></div>`,
  host: {
    role: 'group',
    '[class]': 'hostClasses()',
    '[attr.id]': 'panelId()',
    '[attr.aria-labelledby]': 'labelledBy()',
    '[attr.inert]': 'open() ? null : ""',
  },
})
export class CollapsePanelComponent {
  readonly open = input.required<boolean>();
  readonly panelId = input.required<string>();
  /** El id del botón que lo abre. */
  readonly labelledBy = input.required<string>();

  protected readonly hostClasses = computed(() => `${BASE} ${this.open() ? OPEN : CLOSED}`);
}
