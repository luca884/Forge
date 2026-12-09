import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** La estrella de favorito: un botón con `aria-pressed`; la estrella llena (no solo el color) dice que está marcado. */
@Component({
  selector: 'fg-favorite-toggle',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" class="grid size-11 place-items-center rounded-[10px] text-accent-ink"
      [attr.aria-pressed]="favorite()" [attr.aria-label]="'Favorito: ' + name()" (click)="toggled.emit(!favorite())">
      <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75"
        stroke-linejoin="round" [attr.fill]="favorite() ? 'currentColor' : 'none'">
        <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9L12 3Z" />
      </svg>
    </button>
  `,
  host: { class: 'inline-block' },
})
export class FavoriteToggleComponent {
  readonly name = input.required<string>();
  readonly favorite = input(false);
  /** El valor que se pide: `true` para marcar, `false` para desmarcar. */
  readonly toggled = output<boolean>();
}
