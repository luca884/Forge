import { Routes } from '@angular/router';
import { SessionRepository } from '../domain/session.repository';
import { DexieSessionRepository } from '../data/dexie-session.repository';
import { RoutineRepository } from '../../routines/domain/routine.repository';
import { DexieRoutineRepository } from '../../routines/data/dexie-routine.repository';
import { TrainingDayRepository } from '../../routines/domain/training-day.repository';
import { DexieTrainingDayRepository } from '../../routines/data/dexie-training-day.repository';
import { ExerciseRepository } from '../../exercises/domain/exercise.repository';
import { DexieExerciseRepository } from '../../exercises/data/dexie-exercise.repository';
// EventBus lifted to root in app.config.ts (slice-3/P0.12) — ADR cross-feature subscription.
import { PersonalRecordDetector } from '../domain/services/personal-record-detector';
import { PersonalRecordRepository } from '@core/shared/domain/ports/personal-record.repository';
import { DexiePersonalRecordRepository } from '../../progress/data/repositories/dexie-personal-record.repository';
import { TrainingSessionStore } from './services/training-session.store';
import { RestTimerService } from './services/rest-timer.service';
import { CorrectPastSetUseCase } from '../domain/use-cases/correct-past-set.use-case';
import { ExerciseRecordsRebuilder } from '../domain/services/exercise-records-rebuilder';
import { ExerciseHistoryStore } from '../domain/exercise-history.store';
import { DexieExerciseHistoryStore } from '../data/dexie-exercise-history.store';

export const sessionRepositoryProvider = { provide: SessionRepository, useClass: DexieSessionRepository };

export default [
  {
    path: '',
    providers: [
      sessionRepositoryProvider,
      { provide: RoutineRepository, useClass: DexieRoutineRepository },
      { provide: TrainingDayRepository, useClass: DexieTrainingDayRepository },
      { provide: ExerciseRepository, useClass: DexieExerciseRepository },
      PersonalRecordDetector,
      { provide: PersonalRecordRepository, useClass: DexiePersonalRecordRepository },
      TrainingSessionStore,
      RestTimerService,
      // Correcting a finished session's sets (history/:sessionId).
      CorrectPastSetUseCase,
      ExerciseRecordsRebuilder,
      { provide: ExerciseHistoryStore, useClass: DexieExerciseHistoryStore },
    ],
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./pages/training-home.page').then(m => m.TrainingHomePage),
        // Hoy already shows the "Entrenamiento en curso" card: no second way back to the session.
        data: { hideActiveSessionBar: true },
      },
      {
        path: 'session',
        loadComponent: () =>
          import('./pages/training-session.page').then(m => m.TrainingSessionPage),
        // Focus mode: "Minimizar" is the way out, and the rest timer takes the nav's place.
        data: { hideBottomNav: true },
      },
      {
        // A finished session from "Diario": see and correct its sets.
        path: 'history/:sessionId',
        loadComponent: () =>
          import('./pages/session-detail.page').then(m => m.SessionDetailPage),
      },
      {
        path: 'session/summary',
        loadComponent: () =>
          import('./pages/session-summary.page').then(m => m.SessionSummaryPage),
      },
    ],
  },
] satisfies Routes;
