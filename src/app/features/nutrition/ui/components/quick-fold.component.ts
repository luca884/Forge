import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, model, output } from '@angular/core';
import type { QuickTile } from '../format/quick-tiles';
import { CollapsePanelComponent } from './collapse-panel.component';
import { QuickTilesComponent, type TilePick } from './quick-tiles.component';

/** Un grupo plegable de tarjetas (Frecuentes, Favoritos): el título es un botón con `aria-expanded` y la cantidad. */
@Component({
  selector: 'fg-quick-fold',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, CollapsePanelComponent, QuickTilesComponent],
  template: `
    <ng-template #toggle>
      <button type="button" [id]="foldId() + '-toggle'" [attr.aria-controls]="foldId() + '-panel'" [attr.aria-expanded]="open()"
        (click)="open.set(!open())" class="grid min-h-11 w-full grid-cols-[minmax(0,1fr)_20px] items-center gap-x-3 rounded-sm py-1 text-left">
        <span class="grid">
          <span [class]="embedded() ? 'text-sm font-semibold text-ink' : 't-h3 text-ink'">{{ title() }}</span>
          <span class="text-xs font-medium text-ink-2">{{ tiles().length === 1 ? '1 ítem' : tiles().length + ' ítems' }}{{ note() }}</span>
        </span>
        <svg aria-hidden="true" class="transition-transform motion-reduce:transition-none" [class.rotate-180]="open()" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6" /></svg>
      </button>
    </ng-template>
    @if (embedded()) {
      <h4 class="m-0"><ng-container [ngTemplateOutlet]="toggle" /></h4>
    } @else {
      <h3 class="m-0"><ng-container [ngTemplateOutlet]="toggle" /></h3>
    }
    <fg-collapse-panel [open]="open()" [panelId]="foldId() + '-panel'" [labelledBy]="foldId() + '-toggle'">
      <div class="pt-1">
        <fg-quick-tiles [tiles]="tiles()" [emptyText]="emptyText()" (picked)="picked.emit($event)" (favorite)="favorite.emit($event)" />
      </div>
    </fg-collapse-panel>
  `,
})
export class QuickFoldComponent {
  readonly foldId = input.required<string>();
  readonly title = input.required<string>();
  /** Va detrás de la cantidad: « · Últimas 4 semanas». */
  readonly note = input('');
  readonly tiles = input.required<readonly QuickTile[]>();
  readonly emptyText = input.required<string>();
  /** Dentro de la tarjeta «Comidas» de Salud: un nivel más abajo y no más grande que el título de su sección. */
  readonly embedded = input(false);
  readonly open = model(false);
  readonly picked = output<TilePick>();
  readonly favorite = output<{ readonly tile: QuickTile; readonly value: boolean }>();
}
