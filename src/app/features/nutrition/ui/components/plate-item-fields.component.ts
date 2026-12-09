import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { FormControl, FormRecord, ReactiveFormsModule } from '@angular/forms';
import { FgButtonComponent, FgInputComponent } from '@core/shared/ui';

/** Un ingrediente del plato: el alimento (o su aviso si ya no está) y su campo de gramos en `grams`. */
export interface PlateItemRow {
  readonly foodId: string;
  readonly label: string;
}

/** Los gramos de cada ingrediente del plato; con `removable`, cada uno se puede quitar. */
@Component({
  selector: 'fg-plate-item-fields',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, FgInputComponent, FgButtonComponent],
  template: `
    <ul class="grid gap-2">
      @for (row of rows(); track row.foodId) {
        @if (grams().controls[row.foodId]; as control) {
          <li class="flex items-end gap-2">
            <fg-input class="min-w-0 flex-1" [label]="'Gramos de ' + row.label" inputmode="decimal"
              [tabularNums]="true" [formControl]="control" />
            @if (removable()) {
              <button type="button" fg-button variant="ghost" [attr.aria-label]="'Quitar ' + row.label"
                (click)="removed.emit(row.foodId)">Quitar</button>
            }
          </li>
        }
      }
    </ul>
  `,
})
export class PlateItemFieldsComponent {
  readonly rows = input.required<readonly PlateItemRow[]>();
  /** Un campo por `foodId`: el que arma la pantalla, así sus totales leen los mismos valores. */
  readonly grams = input.required<FormRecord<FormControl<string>>>();
  readonly removable = input(false);
  readonly removed = output<string>();
}
