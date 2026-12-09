import type { Routes } from '@angular/router';
import { mealEntryReadProviders } from '@features/nutrition/ui/nutrition.routes';
import { CapacitorHealthSource } from '../data/capacitor-health.source';
import { DexieBodyEntryRepository } from '../data/dexie-body-entry.repository';
import { DexieCompositionReportRepository } from '../data/dexie-composition-report.repository';
import { BodyEntryRepository } from '../domain/body-entry.repository';
import { CompositionReportRepository } from '../domain/composition-report.repository';
import { DeleteCompositionReportUseCase } from '../domain/use-cases/delete-composition-report.use-case';
import { GetCompositionReportUseCase } from '../domain/use-cases/get-composition-report.use-case';
import { ListCompositionReportsUseCase } from '../domain/use-cases/list-composition-reports.use-case';
import { SaveCompositionReportUseCase } from '../domain/use-cases/save-composition-report.use-case';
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

export const bodyEntryReadProviders = [
  { provide: BodyEntryRepository, useClass: DexieBodyEntryRepository },
  ListBodyEntriesUseCase,
];

export const healthDayReadProviders = [
  { provide: HealthDayRepository, useClass: DexieHealthDayRepository },
  GetHealthDayUseCase,
];

export default [
  {
    path: '',
    providers: [
      ...healthDayReadProviders,
      { provide: HealthSource, useClass: CapacitorHealthSource },
      SaveHealthDaysUseCase,
      GetHealthTrendUseCase,
      SyncHealthUseCase,
      ...bodyEntryReadProviders,
      SaveBodyEntryUseCase,
      DeleteBodyEntryUseCase,
      GetBodyEntryUseCase,
      GetLatestBodyEntryUseCase,
      { provide: CompositionReportRepository, useClass: DexieCompositionReportRepository },
      ListCompositionReportsUseCase,
      SaveCompositionReportUseCase,
      DeleteCompositionReportUseCase,
      GetCompositionReportUseCase,
      ...mealEntryReadProviders,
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
      {
        path: 'composition/new',
        loadComponent: () => import('./pages/composition-report-form.page').then((m) => m.CompositionReportFormPage),
      },
      {
        path: 'composition/:date/edit',
        loadComponent: () => import('./pages/composition-report-form.page').then((m) => m.CompositionReportFormPage),
      },
    ],
  },
] satisfies Routes;
