import type { Routes } from '@angular/router';
import { activityReadProviders } from '@features/activities/ui/activities.routes';
import { bodyEntryReadProviders } from '@features/health/ui/health.routes';
import { mealEntryReadProviders } from '@features/nutrition/ui/nutrition.routes';
import { sessionRepositoryProvider } from '@features/training/ui/training.routes';
import { ListDiaryUseCase } from '../domain/use-cases/list-diary.use-case';

export default [{
  path: '',
  providers: [
    ...activityReadProviders,
    ...bodyEntryReadProviders,
    ...mealEntryReadProviders,
    sessionRepositoryProvider,
    ListDiaryUseCase,
  ],
  loadComponent: () => import('./home.page').then((m) => m.HomePage),
}] satisfies Routes;
