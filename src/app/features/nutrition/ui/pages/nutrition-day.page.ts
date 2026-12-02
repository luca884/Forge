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
    <div class="mx-auto max-w-lg px-4 pt-3 pb-6">
      <fg-nutrition-section [pageHeading]="true" />
    </div>
  `,
})
export class NutritionDayPage {}
