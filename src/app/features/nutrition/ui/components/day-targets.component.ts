import { ChangeDetectionStrategy, Component, inject, input, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { localDayId } from '@features/health/domain/local-day';
import type { DailyTargets } from '../../domain/daily-targets';
import type { Nutrients } from '../../domain/meal-entry.entity';
import { GetDailyTargetsUseCase } from '../../domain/use-cases/get-daily-targets.use-case';
import { formatTargetRows } from '../format/day-targets-format';
import { dailyTargetsReadProviders } from '../nutrition.routes';

/**
 * Consumido / meta / falta del día mostrado. Las metas son las de hoy (no dependen del día), así
 * que se leen una vez. Trae sus propios proveedores para funcionar igual en Comidas y en Salud.
 */
@Component({
  selector: 'fg-day-targets',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  providers: dailyTargetsReadProviders,
  template: `
    <div class="mt-3 text-sm" [attr.aria-busy]="targets() === null">
      @let current = targets();
      @if (current === 'error') {
        <p role="alert" class="text-danger">No se pudieron cargar las metas.</p>
      } @else if (current !== null) {
        @switch (current.status) {
          @case ('targets') {
            <ul class="grid gap-2" aria-label="Metas del día">
              @for (row of rows(current); track row.label) {
                <li class="flex flex-wrap items-baseline gap-x-2">
                  <span class="w-20 text-xs text-ink-2">{{ row.label }}</span>
                  <span class="font-mono text-ink">{{ row.progress }}</span>
                  <span class="font-mono text-xs" [class.text-danger]="row.exceeded" [class.text-ink-2]="!row.exceeded">{{ row.balance }}</span>
                </li>
              }
            </ul>
          }
          @case ('not-configured') {
            <p class="text-ink-2">Configurá tus metas para ver cuánto te falta.</p>
            <a class="inline-flex h-9 items-center text-accent-ink underline touch-target" routerLink="/nutrition/goals">Configurar metas</a>
          }
          @case ('missing-weight') {
            <p class="text-ink-2">Registrá tu peso para ver cuánto te falta.</p>
            <a class="inline-flex h-9 items-center text-accent-ink underline touch-target" routerLink="/health/body/new">Registrar mi peso</a>
          }
          @case ('invalid-profile') {
            <p class="text-ink-2">Revisá tus datos para ver cuánto te falta.</p>
            <a class="inline-flex h-9 items-center text-accent-ink underline touch-target" routerLink="/nutrition/goals">Corregir metas</a>
          }
        }
      }
    </div>
  `,
})
export class DayTargetsComponent implements OnInit {
  private readonly getTargets = inject(GetDailyTargetsUseCase);

  readonly consumed = input.required<Nutrients>();
  protected readonly targets = signal<DailyTargets | 'error' | null>(null);

  ngOnInit(): void {
    this.getTargets.execute(localDayId(new Date())).then(
      (result) => this.targets.set(result),
      () => this.targets.set('error'),
    );
  }

  protected rows(current: Extract<DailyTargets, { status: 'targets' }>) {
    return formatTargetRows(this.consumed(), current.effective);
  }
}
