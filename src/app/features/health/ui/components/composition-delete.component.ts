import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { FgButtonComponent, FgCardComponent } from '@core/shared/ui';

/** «Borrar informe» con confirmación: avisa con `confirmed` solo después de que el usuario acepta. */
@Component({
  selector: 'fg-composition-delete',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FgButtonComponent, FgCardComponent],
  template: `
    @if (confirming()) {
      <fg-card>
        <div role="group" aria-labelledby="delete-composition-prompt" class="flex flex-col gap-2">
          <p id="delete-composition-prompt" class="font-medium text-ink">¿Borrar este informe? No se puede deshacer.</p>
          <div class="flex gap-2">
            <button type="button" fg-button variant="destructive" class="flex-1" [disabled]="busy()" (click)="confirmed.emit()">Borrar</button>
            <button type="button" fg-button variant="ghost" class="flex-1" [disabled]="busy()" (click)="confirming.set(false)">Cancelar</button>
          </div>
        </div>
      </fg-card>
    } @else {
      <button type="button" fg-button variant="destructive" size="lg" class="w-full" [disabled]="busy()" (click)="confirming.set(true)">
        Borrar informe
      </button>
    }
  `,
})
export class CompositionDeleteComponent {
  readonly busy = input(false);
  readonly confirmed = output<void>();
  protected readonly confirming = signal(false);
}
