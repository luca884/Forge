import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { QuickTile } from '../format/quick-tiles';
import { FavoriteToggleComponent } from './favorite-toggle.component';

export interface TilePick {
  readonly tile: QuickTile;
  /** El botón que se tocó: a él vuelve el foco al deshacer. */
  readonly trigger: HTMLElement;
}

/** La grilla de tarjetas de Agregar rápido: un toque agrega; la estrella marca o desmarca el favorito. */
@Component({
  selector: 'fg-quick-tiles',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FavoriteToggleComponent],
  template: `
    @if (tiles().length === 0) {
      <p class="rounded-md border border-dashed border-dash p-4 text-[13px] leading-[18px] text-ink-2">{{ emptyText() }}</p>
    } @else {
      <ul class="grid grid-cols-1 gap-2 min-[341px]:grid-cols-2">
        @for (tile of tiles(); track tile.kind + tile.id) {
          <li class="relative">
            <button type="button" #add (click)="picked.emit({ tile, trigger: add })"
              [attr.aria-label]="'Agregar ' + tile.name + ' (' + tile.meta + ')'"
              class="grid min-h-[84px] w-full grid-cols-[minmax(0,1fr)_28px] content-between gap-x-2 gap-y-1 rounded-lg border border-ink-2 bg-surface p-3 text-left active:bg-accent-soft">
              <span class="break-words font-semibold text-ink">{{ tile.name }}</span>
              <span aria-hidden="true" class="grid size-7 place-items-center rounded-full bg-accent text-accent-on">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 5v14M5 12h14" /></svg>
              </span>
              <span class="col-span-2 pr-9 text-xs font-medium text-ink-2">{{ tile.meta }}</span>
            </button>
            <fg-favorite-toggle class="absolute bottom-0 right-0" [name]="tile.name" [favorite]="tile.favorite"
              (toggled)="favorite.emit({ tile, value: $event })" />
          </li>
        }
      </ul>
    }
  `,
})
export class QuickTilesComponent {
  readonly tiles = input.required<readonly QuickTile[]>();
  readonly emptyText = input.required<string>();
  readonly picked = output<TilePick>();
  readonly favorite = output<{ readonly tile: QuickTile; readonly value: boolean }>();
}
