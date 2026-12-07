import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { UpNavigationService } from '@shell/navigation/up-navigation.service';
import { UserPreferencesService } from '@core/profile/user-preferences.service';
import { FgButtonComponent, FgCardComponent, FgInputComponent, FgPageHeaderComponent } from '@core/shared/ui';
import type { BodyEntry, BodyMeasurement } from '../../domain/body-entry.entity';
import { localDayId } from '../../domain/local-day';
import { DeleteBodyEntryUseCase } from '../../domain/use-cases/delete-body-entry.use-case';
import { GetBodyEntryUseCase } from '../../domain/use-cases/get-body-entry.use-case';
import { SaveBodyEntryUseCase } from '../../domain/use-cases/save-body-entry.use-case';
import { kgToWeightInput, parseDecimal, weightInputToKg } from '../format/body-format';

type MeasurementControl = 'waist' | 'hip' | 'chest' | 'arm' | 'thigh' | 'calf';

const MEASUREMENTS: readonly { control: MeasurementControl; field: BodyMeasurement; label: string }[] = [
  { control: 'waist', field: 'waistCm', label: 'Cintura' },
  { control: 'hip', field: 'hipCm', label: 'Cadera' },
  { control: 'chest', field: 'chestCm', label: 'Pecho' },
  { control: 'arm', field: 'armCm', label: 'Brazo' },
  { control: 'thigh', field: 'thighCm', label: 'Muslo' },
  { control: 'calf', field: 'calfCm', label: 'Gemelo' },
];

const toInput = (value: number | null): string => (value === null ? '' : String(value));

/** Carga o edición del peso y las medidas de un día (odd/tasks/peso-cuerpo.md S1-S4). */
@Component({
  selector: 'fg-body-entry-form-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, FgPageHeaderComponent, FgInputComponent, FgButtonComponent, FgCardComponent],
  template: `
    <fg-page-header
      [title]="editingId ? 'Editar registro' : 'Nuevo registro'"
      leadingIcon="chevron-left"
      (leadingClick)="back()"
    ></fg-page-header>

    <div class="px-4 pt-3 pb-6 flex flex-col gap-4">
      @if (isLoading()) {
        <p class="t-body text-ink-2">Cargando...</p>
      } @else if (notFound()) {
        <p class="t-body text-ink-2">No hay un registro para ese día.</p>
      } @else {
        <fg-card>
          <form [formGroup]="form" (ngSubmit)="onSubmit()" class="flex flex-col gap-4">
            <label class="flex flex-col gap-1.5">
              <span class="t-caption text-ink-2">Fecha</span>
              <input
                type="date"
                formControlName="date"
                [max]="today"
                class="h-11 px-3 rounded-[10px] bg-surface border border-line text-ink t-body"
              />
              <span class="t-caption text-ink-2">Si ese día ya tiene un registro, se reemplaza.</span>
            </label>

            <fg-input
              label="Peso"
              type="text"
              inputmode="decimal"
              [suffix]="unit()"
              [tabularNums]="true"
              formControlName="weight"
            ></fg-input>

            <fieldset class="flex flex-col gap-3">
              <legend class="t-caption text-ink-2 mb-1.5">Medidas con cinta (opcional)</legend>
              <div class="grid grid-cols-2 gap-3">
                @for (m of measurements; track m.control) {
                  <fg-input
                    [label]="m.label"
                    type="text"
                    inputmode="decimal"
                    suffix="cm"
                    [tabularNums]="true"
                    [formControlName]="m.control"
                  ></fg-input>
                }
              </div>
            </fieldset>

            <button type="submit" fg-button variant="primary" size="lg" class="w-full" [disabled]="isSaving()">
              Guardar
            </button>
          </form>
        </fg-card>

        @if (confirmingDelete()) {
          <fg-card>
            <div role="group" aria-labelledby="delete-body-prompt" class="flex flex-col gap-2">
              <p id="delete-body-prompt" class="font-medium text-ink">
                ¿Borrar este registro? No se puede deshacer.
              </p>
              <div class="flex gap-2">
                <button type="button" fg-button variant="destructive" class="flex-1"
                  [disabled]="isDeleting()" (click)="onDelete()">Borrar</button>
                <button type="button" fg-button variant="ghost" class="flex-1"
                  [disabled]="isDeleting()" (click)="confirmingDelete.set(false)">Cancelar</button>
              </div>
            </div>
          </fg-card>
        } @else if (editingId) {
          <button
            type="button"
            fg-button
            variant="destructive"
            size="lg"
            class="w-full"
            [disabled]="isDeleting()"
            (click)="confirmingDelete.set(true)"
          >
            Borrar registro
          </button>
        }

        @if (formError()) {
          <p class="t-body-sm text-danger" role="alert">{{ formError() }}</p>
        }
      }
    </div>
  `,
})
export class BodyEntryFormPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly navigation = inject(UpNavigationService);
  private readonly prefs = inject(UserPreferencesService);
  private readonly saveEntry = inject(SaveBodyEntryUseCase);
  private readonly deleteEntry = inject(DeleteBodyEntryUseCase);
  private readonly getEntry = inject(GetBodyEntryUseCase);

  readonly measurements = MEASUREMENTS;
  readonly unit = this.prefs.unit;
  readonly today = localDayId(new Date());
  /** El día que se está editando, o null al cargar uno nuevo. */
  readonly editingId = this.route.snapshot.paramMap.get('id');

  readonly isLoading = signal(true);
  readonly notFound = signal(false);
  readonly isSaving = signal(false);
  readonly confirmingDelete = signal(false);
  readonly isDeleting = signal(false);
  readonly formError = signal<string | null>(null);

  readonly form = inject(FormBuilder).nonNullable.group({
    date: this.today,
    weight: '',
    waist: '',
    hip: '',
    chest: '',
    arm: '',
    thigh: '',
    calf: '',
  });

  /** Peso guardado y cómo se mostró: si el usuario no lo toca, se conserva el kg exacto. */
  private loadedWeight: { kg: number; shown: string } | null = null;

  ngOnInit(): void {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      await this.prefs.loadOnce();
      if (this.editingId === null) return;
      const entry = await this.getEntry.execute(this.editingId);
      if (entry === null) {
        this.notFound.set(true);
        return;
      }
      this.fill(entry);
    } finally {
      this.isLoading.set(false);
    }
  }

  private fill(entry: BodyEntry): void {
    const weight = entry.weightKg === null ? '' : kgToWeightInput(entry.weightKg, this.unit());
    this.loadedWeight = entry.weightKg === null ? null : { kg: entry.weightKg, shown: weight };
    this.form.setValue({
      date: entry.id,
      weight,
      ...(Object.fromEntries(MEASUREMENTS.map((m) => [m.control, toInput(entry[m.field])])) as Record<MeasurementControl, string>),
    });
  }

  async onSubmit(): Promise<void> {
    const value = this.form.getRawValue();
    this.formError.set(null);
    if (!value.date) {
      this.formError.set('Elegí una fecha.');
      return;
    }
    if (value.date > localDayId(new Date())) {
      this.formError.set('La fecha no puede ser futura.');
      return;
    }

    const weightKg =
      this.loadedWeight !== null && value.weight === this.loadedWeight.shown
        ? this.loadedWeight.kg
        : weightInputToKg(value.weight, this.unit());
    const measurements = Object.fromEntries(MEASUREMENTS.map((m) => [m.field, parseDecimal(value[m.control])])) as Record<
      BodyMeasurement,
      number | null
    >;

    this.isSaving.set(true);
    try {
      await this.saveEntry.execute({ id: value.date, weightKg, ...measurements }, this.editingId ?? undefined);
      await this.navigation.up();
    } catch (err) {
      this.formError.set(err instanceof Error ? err.message : 'No se pudo guardar el registro.');
    } finally {
      this.isSaving.set(false);
    }
  }

  async onDelete(): Promise<void> {
    if (this.editingId === null || this.isDeleting()) return;
    this.isDeleting.set(true);
    this.formError.set(null);
    try {
      await this.deleteEntry.execute(this.editingId);
      await this.navigation.up();
    } catch (err) {
      this.formError.set(err instanceof Error ? err.message : 'No se pudo borrar el registro.');
    } finally {
      this.isDeleting.set(false);
    }
  }

  back(): void {
    void this.navigation.up();
  }
}
