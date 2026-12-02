import { ChangeDetectionStrategy, Component } from '@angular/core';
import { healthDayReadProviders } from '@features/health/ui/health.routes';
import { NutritionSectionComponent } from '../components/nutrition-section.component';

@Component({
  selector: 'fg-nutrition-day-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NutritionSectionComponent],
  providers: healthDayReadProviders,
  template: `
    <div class="mx-auto max-w-lg px-5 py-6">
      <h1 class="t-h1 mb-4 text-ink">Comidas del día</h1>
      <fg-nutrition-section />
    </div>
  `,
})
export class NutritionDayPage {}
