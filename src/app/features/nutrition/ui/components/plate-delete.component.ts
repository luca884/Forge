import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { FgButtonComponent, FgCardComponent } from '@core/shared/ui';

/** «Borrar plato» con confirmación: avisa con `confirmed` solo después de que el usuario acepta. */
@Component({
  selector: 'fg-plate-delete',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FgButtonComponent, FgCardComponent],
  template: `
    @if (confirming()) {
      <fg-card>
        <div role="group" aria-labelledby="delete-plate-prompt" class="flex flex-col gap-2">
          <p id="delete-plate-prompt" class="font-medium text-ink">¿Borrar este plato? Las comidas ya registradas no cambian.</p>
          <div class="flex gap-2">
            <button type="button" fg-button variant="destructive" class="flex-1" [disabled]="busy()" (click)="confirmed.emit()">Borrar</button>
            <button type="button" fg-button variant="ghost" class="flex-1" [disabled]="busy()" (click)="confirming.set(false)">Cancelar</button>
          </div>
        </div>
      </fg-card>
    } @else {
      <button type="button" fg-button variant="destructive" size="lg" class="w-full" [disabled]="busy()" (click)="confirming.set(true)">
        Borrar plato
      </button>
    }
  `,
})
export class PlateDeleteComponent {
  readonly busy = input(false);
  readonly confirmed = output<void>();
  protected readonly confirming = signal(false);
}
