import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { localDayId } from '@features/health/domain/local-day';
import type { DailyTargets } from '../../domain/daily-targets';
import type { Nutrients } from '../../domain/meal-entry.entity';
import { GetDailyTargetsUseCase } from '../../domain/use-cases/get-daily-targets.use-case';
import { formatTargetRows } from '../format/day-targets-format';
import { formatConsumed } from '../format/nutrition-day-format';
import { dailyTargetsReadProviders } from '../nutrition.routes';
import { DayExtrasComponent } from './day-extras.component';
import { KcalCardComponent } from './kcal-card.component';
import { MacroCardComponent } from './macro-card.component';

/**
 * Consumido del día mostrado frente a las metas: el anillo de calorías y una tarjeta por macro. Las
 * metas son las de hoy (no dependen del día), así que se leen una vez. Trae sus propios proveedores
 * para funcionar igual en Comidas y en Salud.
 */
@Component({
  selector: 'fg-day-targets',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, DayExtrasComponent, KcalCardComponent, MacroCardComponent],
  providers: dailyTargetsReadProviders,
  templateUrl: './day-targets.component.html',
})
export class DayTargetsComponent implements OnInit {
  private readonly getTargets = inject(GetDailyTargetsUseCase);

  readonly consumed = input.required<Nutrients>();
  /** «Consumido hoy», «Consumido ayer»... */
  readonly heading = input.required<string>();
  readonly burned = input.required<string>();
  readonly water = input.required<string>();
  /** Dentro de la tarjeta «Comidas» de Salud: el título es un nivel más abajo y no más grande que el de la tarjeta. */
  readonly embedded = input(false);
  protected readonly targets = signal<DailyTargets | 'error' | null>(null);
  protected readonly rows = computed(() => {
    const current = this.targets();
    return current === null || current === 'error' || current.status !== 'targets' ? [] : formatTargetRows(this.consumed(), current.effective);
  });
  protected readonly consumedText = computed(() => formatConsumed(this.consumed()));

  ngOnInit(): void {
    this.getTargets.execute(localDayId(new Date())).then(
      (result) => this.targets.set(result),
      () => this.targets.set('error'),
    );
  }
}
