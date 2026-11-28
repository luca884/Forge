import type { Routes } from '@angular/router';
import { DexieMealEntryRepository } from '@features/nutrition/data/dexie-meal-entry.repository';
import { MealEntryRepository } from '@features/nutrition/domain/meal-entry.repository';
import { ListMealEntriesUseCase } from '@features/nutrition/domain/use-cases/list-meal-entries.use-case';
import { CapacitorHealthSource } from '../data/capacitor-health.source';
import { DexieBodyEntryRepository } from '../data/dexie-body-entry.repository';
import { BodyEntryRepository } from '../domain/body-entry.repository';
import { DeleteBodyEntryUseCase } from '../domain/use-cases/delete-body-entry.use-case';
import { GetBodyEntryUseCase } from '../domain/use-cases/get-body-entry.use-case';
import { GetLatestBodyEntryUseCase } from '../domain/use-cases/get-latest-body-entry.use-case';
import { ListBodyEntriesUseCase } from '../domain/use-cases/list-body-entries.use-case';
import { SaveBodyEntryUseCase } from '../domain/use-cases/save-body-entry.use-case';
import { DexieHealthDayRepository } from '../data/dexie-health-day.repository';
import { HealthDayRepository } from '../domain/health-day.repository';
import { HealthSource } from '../domain/health-source';
import { GetHealthDayUseCase } from '../domain/use-cases/get-health-day.use-case';
import { GetHealthTrendUseCase } from '../domain/use-cases/get-health-trend.use-case';
import { SaveHealthDaysUseCase } from '../domain/use-cases/save-health-days.use-case';
import { SyncHealthUseCase } from '../domain/use-cases/sync-health.use-case';

export default [
  {
    path: '',
    providers: [
      { provide: HealthDayRepository, useClass: DexieHealthDayRepository },
      { provide: HealthSource, useClass: CapacitorHealthSource },
      SaveHealthDaysUseCase,
      GetHealthDayUseCase,
      GetHealthTrendUseCase,
      SyncHealthUseCase,
      { provide: BodyEntryRepository, useClass: DexieBodyEntryRepository },
      SaveBodyEntryUseCase,
      DeleteBodyEntryUseCase,
      GetBodyEntryUseCase,
      ListBodyEntriesUseCase,
      GetLatestBodyEntryUseCase,
      { provide: MealEntryRepository, useClass: DexieMealEntryRepository },
      ListMealEntriesUseCase,
    ],
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./pages/health.page').then((m) => m.HealthPage),
      },
      {
        path: 'body/new',
        loadComponent: () => import('./pages/body-entry-form.page').then((m) => m.BodyEntryFormPage),
      },
      {
        path: 'body/:id/edit',
        loadComponent: () => import('./pages/body-entry-form.page').then((m) => m.BodyEntryFormPage),
      },
    ],
  },
] satisfies Routes;
