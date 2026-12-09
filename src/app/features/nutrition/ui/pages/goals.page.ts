import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { map, startWith } from 'rxjs';
import { FgButtonComponent, FgCardComponent, FgPageHeaderComponent } from '@core/shared/ui';
import { localDayId } from '@features/health/domain/local-day';
import { UpNavigationService } from '@shell/navigation/up-navigation.service';
import { GetLatestWeightUseCase } from '../../domain/use-cases/get-latest-weight.use-case';
import { GetNutritionSettingsUseCase } from '../../domain/use-cases/get-nutrition-settings.use-case';
import { SaveNutritionSettingsUseCase } from '../../domain/use-cases/save-nutrition-settings.use-case';
import { GoalsProfileFieldsComponent } from '../components/goals-profile-fields.component';
import { GoalsTargetsComponent } from '../components/goals-targets.component';
import { ESTIMATION_DISCLAIMER } from '../format/goals-format';
import { createGoalsForm, formValueOf, settingsInputOf } from '../goals-form';

@Component({
  selector: 'fg-goals-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule, FgButtonComponent, FgCardComponent, FgPageHeaderComponent, GoalsProfileFieldsComponent,
    GoalsTargetsComponent,
  ],
  template: `
    <fg-page-header title="Metas" leadingIcon="chevron-left" (leadingClick)="back()" />

    <div class="px-4 pt-3 pb-6 flex flex-col gap-4" [attr.aria-busy]="isLoading() || isBusy()">
      @if (isLoading()) {
        <p class="t-body text-ink-2">Cargando...</p>
      } @else {
        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="flex flex-col gap-4">
          <fg-card><fg-goals-profile-fields [form]="form" /></fg-card>
          <fg-goals-targets [form]="form" [value]="value()" [weightKg]="weightKg()" [today]="today" />
          <p class="t-body-sm text-ink-2">{{ disclaimer }}</p>
          <button type="submit" fg-button variant="primary" size="lg" class="w-full" [disabled]="isBusy()">
            Guardar
          </button>
        </form>
      }
      @if (formError(); as message) {
        <p class="t-body-sm text-danger" role="alert">{{ message }}</p>
      }
      @if (saved()) {
        <p class="t-body-sm text-ink" role="status">Metas guardadas.</p>
      }
    </div>
  `,
})
export class GoalsPage implements OnInit {
  private readonly navigation = inject(UpNavigationService);
  private readonly getSettings = inject(GetNutritionSettingsUseCase);
  private readonly getWeight = inject(GetLatestWeightUseCase);
  private readonly saveSettings = inject(SaveNutritionSettingsUseCase);

  protected readonly disclaimer = ESTIMATION_DISCLAIMER;
  protected readonly today = localDayId(new Date());
  protected readonly form = createGoalsForm();
  protected readonly value = toSignal(
    this.form.valueChanges.pipe(startWith(null), map(() => this.form.getRawValue())),
    { requireSync: true },
  );
  protected readonly weightKg = signal<number | null>(null);
  protected readonly isLoading = signal(true);
  protected readonly isBusy = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly saved = signal(false);

  ngOnInit(): void {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      const [settings, weightKg] = await Promise.all([this.getSettings.execute(), this.getWeight.execute()]);
      if (settings !== null) this.form.setValue(formValueOf(settings));
      this.weightKg.set(weightKg);
    } catch (err) {
      this.formError.set(err instanceof Error ? err.message : 'No se pudieron cargar las metas.');
    } finally {
      this.isLoading.set(false);
    }
  }

  protected async onSubmit(): Promise<void> {
    if (this.isBusy()) return;
    this.isBusy.set(true);
    this.formError.set(null);
    this.saved.set(false);
    try {
      await this.saveSettings.execute(settingsInputOf(this.form.getRawValue()));
      this.saved.set(true);
    } catch (err) {
      this.formError.set(err instanceof Error ? err.message : 'No se pudieron guardar las metas.');
    } finally {
      this.isBusy.set(false);
    }
  }

  protected back(): Promise<boolean> {
    return this.navigation.up();
  }
}
