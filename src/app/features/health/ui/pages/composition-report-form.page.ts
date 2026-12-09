import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { FgButtonComponent, FgCardComponent, FgInputComponent, FgPageHeaderComponent } from '@core/shared/ui';
import { UpNavigationService } from '@shell/navigation/up-navigation.service';
import { COMPOSITION_MASSES, type CompositionReport } from '../../domain/composition-report.entity';
import { localDayId } from '../../domain/local-day';
import { DeleteCompositionReportUseCase } from '../../domain/use-cases/delete-composition-report.use-case';
import { GetCompositionReportUseCase } from '../../domain/use-cases/get-composition-report.use-case';
import { SaveCompositionReportUseCase } from '../../domain/use-cases/save-composition-report.use-case';
import { parseDecimal } from '../format/body-format';
import { MASS_ROWS } from '../format/composition-format';
import { CompositionDeleteComponent } from '../components/composition-delete.component';

const toInput = (value: number | null): string => (value === null ? '' : String(value));
/** Vacío no es un número: la entidad lo rechaza con su mensaje. */
const toKg = (text: string): number => parseDecimal(text) ?? Number.NaN;

/** Carga, edición y borrado de un informe de composición (odd/tasks/composicion.md S2.1, S2.3). */
@Component({
  selector: 'fg-composition-report-form-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, FgPageHeaderComponent, FgInputComponent, FgButtonComponent, FgCardComponent, CompositionDeleteComponent],
  template: `
    <fg-page-header [title]="editingId ? 'Editar informe' : 'Nuevo informe'" leadingIcon="chevron-left" (leadingClick)="back()"></fg-page-header>

    <div class="px-4 pt-3 pb-6 flex flex-col gap-4">
      @if (isLoading()) {
        <p class="t-body text-ink-2">Cargando...</p>
      } @else if (loadError()) {
        <p class="t-body-sm text-danger" role="alert">No se pudo cargar el informe.</p>
      } @else if (notFound()) {
        <p class="t-body text-ink-2">No hay un informe para ese día.</p>
      } @else {
        <fg-card>
          <form [formGroup]="form" (ngSubmit)="onSubmit()" class="flex flex-col gap-4">
            <label class="flex flex-col gap-1.5">
              <span class="t-caption text-ink-2">Fecha</span>
              <input type="date" formControlName="date" [max]="today" class="h-11 px-3 rounded-[10px] bg-surface border border-line text-ink t-body" />
              @if (!editingId) {
                <span class="t-caption text-ink-2">Si ese día ya tiene un informe, se reemplaza.</span>
              }
            </label>
            <div class="grid grid-cols-2 gap-3">
              @for (m of masses; track m.kg) {
                <fg-input [label]="m.label" type="text" inputmode="decimal" suffix="kg" [tabularNums]="true" [formControlName]="m.kg"></fg-input>
              }
            </div>
            <fg-input label="Suma de 6 pliegues (opcional)" type="text" inputmode="decimal" suffix="mm" [tabularNums]="true" formControlName="sumSixSkinfoldsMm"></fg-input>
            <button type="submit" fg-button variant="primary" size="lg" class="w-full" [disabled]="isSaving()">Guardar</button>
          </form>
        </fg-card>

        @if (editingId) {
          <fg-composition-delete [busy]="isDeleting()" (confirmed)="onDelete()" />
        }
        @if (formError()) {
          <p class="t-body-sm text-danger" role="alert">{{ formError() }}</p>
        }
      }
    </div>
  `,
})
export class CompositionReportFormPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly navigation = inject(UpNavigationService);
  private readonly saveReport = inject(SaveCompositionReportUseCase);
  private readonly deleteReport = inject(DeleteCompositionReportUseCase);
  private readonly getReport = inject(GetCompositionReportUseCase);

  readonly masses = MASS_ROWS;
  readonly today = localDayId(new Date());
  /** El día del informe que se está editando, o null al cargar uno nuevo. */
  readonly editingId = this.route.snapshot.paramMap.get('date');

  readonly isLoading = signal(true);
  readonly notFound = signal(false);
  readonly loadError = signal(false);
  readonly isSaving = signal(false);
  readonly isDeleting = signal(false);
  readonly formError = signal<string | null>(null);

  readonly form = inject(FormBuilder).nonNullable.group({
    date: this.today,
    adiposeKg: '',
    muscleKg: '',
    boneKg: '',
    residualKg: '',
    skinKg: '',
    sumSixSkinfoldsMm: '',
  });

  ngOnInit(): void {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      if (this.editingId === null) return;
      const report = await this.getReport.execute(this.editingId);
      if (report === null) this.notFound.set(true);
      else this.fill(report);
    } catch {
      // Sin el informe cargado no hay formulario: guardar o borrar pisaría el informe guardado.
      this.loadError.set(true);
    } finally {
      this.isLoading.set(false);
    }
  }

  private fill(report: CompositionReport): void {
    this.form.setValue({
      date: report.id,
      ...(Object.fromEntries(COMPOSITION_MASSES.map((mass) => [mass, String(report[mass])])) as Record<(typeof COMPOSITION_MASSES)[number], string>),
      sumSixSkinfoldsMm: toInput(report.sumSixSkinfoldsMm),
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
    this.isSaving.set(true);
    try {
      await this.saveReport.execute(
        {
          id: value.date,
          adiposeKg: toKg(value.adiposeKg),
          muscleKg: toKg(value.muscleKg),
          boneKg: toKg(value.boneKg),
          residualKg: toKg(value.residualKg),
          skinKg: toKg(value.skinKg),
          sumSixSkinfoldsMm: parseDecimal(value.sumSixSkinfoldsMm),
        },
        this.editingId ?? undefined,
      );
      await this.navigation.up();
    } catch (err) {
      this.formError.set(err instanceof Error ? err.message : 'No se pudo guardar el informe.');
    } finally {
      this.isSaving.set(false);
    }
  }

  async onDelete(): Promise<void> {
    if (this.editingId === null || this.isDeleting()) return;
    this.isDeleting.set(true);
    this.formError.set(null);
    try {
      await this.deleteReport.execute(this.editingId);
      await this.navigation.up();
    } catch (err) {
      this.formError.set(err instanceof Error ? err.message : 'No se pudo borrar el informe.');
    } finally {
      this.isDeleting.set(false);
    }
  }

  back(): void {
    void this.navigation.up();
  }
}
