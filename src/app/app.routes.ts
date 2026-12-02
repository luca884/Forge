import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadChildren: () => import('@features/home/ui/home.routes').then((m) => m.default),
  },
  {
    path: 'history',
    data: { showHistory: true },
    loadChildren: () => import('@features/home/ui/home.routes').then((m) => m.default),
  },
  {
    path: 'training',
    loadChildren: () =>
      import('@features/training/ui/training.routes').then((m) => m.default),
  },
  {
    path: 'routines',
    loadChildren: () =>
      import('@features/routines/ui/routines.routes').then((m) => m.default),
  },
  {
    path: 'exercises',
    loadChildren: () =>
      import('@features/exercises/ui/exercises.routes').then((m) => m.default),
  },
  {
    path: 'progress',
    loadChildren: () =>
      import('@features/progress/ui/progress.routes').then((m) => m.PROGRESS_ROUTES),
  },
  {
    path: 'profile',
    loadChildren: () =>
      import('@features/profile/ui/profile.routes').then((m) => m.PROFILE_ROUTES),
  },
  {
    path: 'activities',
    loadChildren: () =>
      import('@features/activities/ui/activities.routes').then((m) => m.default),
  },
  {
    path: 'health',
    loadChildren: () =>
      import('@features/health/ui/health.routes').then((m) => m.default),
  },
  {
    path: 'nutrition',
    loadChildren: () =>
      import('@features/nutrition/ui/nutrition.routes').then((m) => m.default),
  },
  {
    path: '**',
    redirectTo: '/',
  },
];
