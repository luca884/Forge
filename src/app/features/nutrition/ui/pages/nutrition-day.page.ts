import { ChangeDetectionStrategy, Component } from '@angular/core';
import { healthDayReadProviders } from '@features/health/ui/health.routes';
import { NutritionSectionComponent } from '../components/nutrition-section.component';

@Component({
  selector: 'fg-nutrition-day-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NutritionSectionComponent],
  providers: healthDayReadProviders,
  template: `<fg-nutrition-section [pageHeading]="true" />`,
})
export class NutritionDayPage {}
