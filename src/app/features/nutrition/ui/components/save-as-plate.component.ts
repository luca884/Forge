import { ChangeDetectionStrategy, Component, inject, input, OnInit, output, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FgButtonComponent, FgInputComponent } from '@core/shared/ui';
import { SavePlateFromEntriesUseCase } from '../../domain/use-cases/save-plate-from-entries.use-case';

/** Pide el nombre y guarda como plato las comidas que se cargaron ingrediente por ingrediente. */
@Component({
  selector: 'fg-save-as-plate',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, FgInputComponent, FgButtonComponent],
  template: `
    <div class="mt-3 flex flex-col gap-2" role="group" aria-label="Guardar como plato" [attr.aria-busy]="busy()">
      <fg-input label="Nombre del plato" [formControl]="name" />
      @if (error(); as message) {
        <p class="text-sm text-danger" role="alert">{{ message }}</p>
      }
      <div class="flex gap-2">
        <button type="button" fg-button size="sm" [disabled]="busy()" (click)="save()">Guardar</button>
        <button type="button" fg-button size="sm" variant="ghost" [disabled]="busy()" (click)="cancelled.emit()">Cancelar</button>
      </div>
    </div>
  `,
})
export class SaveAsPlateComponent implements OnInit {
  private readonly saveFromEntries = inject(SavePlateFromEntriesUseCase);

  readonly entryIds = input.required<readonly string[]>();
  readonly initialName = input('');
  /** El nombre con el que quedó guardado el plato. */
  readonly saved = output<string>();
  readonly cancelled = output<void>();

  protected readonly name = new FormControl('', { nonNullable: true });
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.name.setValue(this.initialName());
  }

  protected async save(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      const plate = await this.saveFromEntries.execute({ name: this.name.value, entryIds: this.entryIds() });
      this.saved.emit(plate.name);
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'No se pudo guardar el plato.');
    } finally {
      this.busy.set(false);
    }
  }
}
