/**
 * TrainingSessionPage spec (D-1, D-4, D-5) — TDD strict.
 *
 * RestTimerService uses import.meta.url (Web Worker factory) which Jest cannot handle.
 * We mock the module to avoid the SyntaxError at module load time.
 */

// Must be hoisted before any imports that transitively load the worker factory.
jest.mock('../services/rest-timer-worker.factory', () => ({
  createRestTimerWorker: jest.fn(() => ({
    postMessage: jest.fn(),
    terminate: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    onmessage: null,
    onerror: null,
  })),
}));

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { By } from '@angular/platform-browser';
import { TrainingSessionPage } from './training-session.page';
import { TrainingSessionStore } from '../services/training-session.store';
import { TrainingDayRepository } from '../../../routines/domain/training-day.repository';
import { ExerciseRepository } from '../../../exercises/domain/exercise.repository';
import { LogSetUseCase } from '../../domain/use-cases/log-set.use-case';
import { CompleteSessionUseCase } from '../../domain/use-cases/complete-session.use-case';
import { CancelSessionUseCase } from '../../domain/use-cases/cancel-session.use-case';
import { EditWorkedSetUseCase } from '../../domain/use-cases/edit-worked-set.use-case';
import { RemoveWorkedSetUseCase } from '../../domain/use-cases/remove-worked-set.use-case';
import { GetProgressionTargetUseCase } from '../../domain/use-cases/get-progression-target.use-case';
import { GetPreviousSessionSetsUseCase } from '../../domain/use-cases/get-previous-session-sets.use-case';
import { ProgressionTargetCalculator } from '../../domain/services/progression-target-calculator';
import { UserPreferencesService } from '@core/profile/user-preferences.service';
import { RestPreferencesService } from '@core/rest-preferences/rest-preferences.service';
import { ScreenWakeLockService } from '@core/wake-lock/screen-wake-lock.service';
import type { PreferredUnit } from '@features/profile/domain/value-objects/preferred-unit.vo';
import type { WorkedSet } from '../../domain/worked-set';
import { Router } from '@angular/router';
import { UpNavigationService } from '@shell/navigation/up-navigation.service';
import { SessionRepository } from '../../domain/session.repository';
import { PersonalRecordDetector } from '../../domain/services/personal-record-detector';
import { EventBus } from '@core/shared/events/event-bus';
import { PersonalRecordRepository } from '@core/shared/domain/ports/personal-record.repository';
import { RestTimerService } from '../services/rest-timer.service';
import { NotificationPermissionService } from '@core/notifications/notification-permission.service';
import { PrCelebrationComponent } from '../components/pr-celebration.component';
import { ExerciseSessionCardComponent } from '../components/exercise-session-card.component';
import { ToastService, FgSkeletonComponent } from '@core/shared/ui';
import { CdkDropList, type CdkDragDrop } from '@angular/cdk/drag-drop';
import { ReorderExercisesInDayUseCase } from '../../../routines/domain/use-cases/reorder-exercises-in-day.use-case';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeSession(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'session-1',
    routineId: 'routine-1',
    dayId: 'day-1',
    date: '2026-05-15',
    startedAt: new Date(),
    status: 'in-progress',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function makeExercise(id: string, name: string) {
  return { id, name, trackingType: 'weight-reps' as const };
}

function makeExerciseInDay(exerciseId: string, targetCount: number) {
  return {
    exerciseId,
    targetSets: Array.from({ length: targetCount }, (_, i) => ({ id: `target-${exerciseId}-${i}` })),
  };
}

function makeWorkedSet(exerciseId: string, overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: `ws-${Math.random()}`,
    sessionId: 'session-1',
    exerciseId,
    type: 'weight-reps',
    reps: { value: 10 },
    weight: { value: 80 },
    isPR: false,
    createdAt: new Date(),
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe('TrainingSessionPage', () => {
  let fixture: ComponentFixture<TrainingSessionPage>;
  let unitSignal: ReturnType<typeof signal<PreferredUnit>>;
  let loadOnceSpy: jest.Mock;
  let activeSessionSignal: ReturnType<typeof signal<unknown>>;
  let workedSetsSignal: ReturnType<typeof signal<unknown[]>>;
  let setsByExerciseSignal: ReturnType<typeof signal<Map<string, unknown[]>>>;
  let elapsedSecondsSignal: ReturnType<typeof signal<number>>;
  let mockStore: {
    activeSession: ReturnType<typeof signal<unknown>>;
    workedSets: ReturnType<typeof signal<unknown[]>>;
    setsByExercise: ReturnType<typeof signal<Map<string, unknown[]>>>;
    loadActive: jest.Mock;
    refreshSets: jest.Mock;
    elapsedSeconds: ReturnType<typeof signal<number>>;
  };
  let mockPrRepo: {
    save: jest.Mock;
    findCurrent: jest.Mock;
    findAll: jest.Mock;
    getCurrentForExercise: jest.Mock;
    listAll: jest.Mock;
  };
  let mockLogSetUseCase: { execute: jest.Mock };
  let mockDayRepo: { getById: jest.Mock };
  let mockExerciseRepo: { getAll: jest.Mock };
  let wakeLock: { hold: jest.Mock; release: jest.Mock };

  beforeEach(async () => {
    unitSignal = signal<PreferredUnit>('lb');
    wakeLock = { hold: jest.fn(), release: jest.fn() };
    loadOnceSpy = jest.fn().mockResolvedValue(undefined);

    activeSessionSignal = signal(null);
    workedSetsSignal = signal([]);
    setsByExerciseSignal = signal(new Map());
    elapsedSecondsSignal = signal(0);

    mockStore = {
      activeSession: activeSessionSignal,
      workedSets: workedSetsSignal,
      setsByExercise: setsByExerciseSignal,
      loadActive: jest.fn().mockResolvedValue(undefined),
      refreshSets: jest.fn().mockResolvedValue(undefined),
      elapsedSeconds: elapsedSecondsSignal,
    };

    // Extended mock — includes getCurrentForExercise required by D-5
    mockPrRepo = {
      save: jest.fn(),
      findCurrent: jest.fn(),
      findAll: jest.fn(),
      getCurrentForExercise: jest.fn().mockResolvedValue(null),
      listAll: jest.fn().mockResolvedValue([]),
    };

    mockLogSetUseCase = { execute: jest.fn() };

    mockDayRepo = { getById: jest.fn().mockResolvedValue(null) };
    mockExerciseRepo = { getAll: jest.fn().mockResolvedValue([]) };

    await TestBed.configureTestingModule({
      imports: [TrainingSessionPage],
      providers: [
        { provide: UserPreferencesService, useValue: { unit: unitSignal, loadOnce: loadOnceSpy } },
        { provide: TrainingSessionStore, useValue: mockStore },
        { provide: TrainingDayRepository, useValue: mockDayRepo },
        { provide: ExerciseRepository, useValue: mockExerciseRepo },
        { provide: LogSetUseCase, useValue: mockLogSetUseCase },
        { provide: CompleteSessionUseCase, useValue: { execute: jest.fn() } },
        { provide: Router, useValue: { navigate: jest.fn() } },
        { provide: UpNavigationService, useValue: { up: jest.fn().mockResolvedValue(true) } },
        // LogSetUseCase and CompleteSessionUseCase are in component providers[] and inject these:
        { provide: SessionRepository, useValue: { save: jest.fn(), addSetToSession: jest.fn(), getActive: jest.fn(), getById: jest.fn(), getSetsForSession: jest.fn(), getAllWorkedSetsForExercise: jest.fn().mockResolvedValue([]) } },
        { provide: PersonalRecordDetector, useValue: { detect: jest.fn().mockResolvedValue(null), isPR: jest.fn().mockReturnValue(false) } },
        { provide: EventBus, useValue: { publish: jest.fn(), subscribe: jest.fn(() => () => {}) } },
        { provide: PersonalRecordRepository, useValue: mockPrRepo },
        { provide: RestTimerService, useValue: { remaining: signal(null), start: jest.fn(), skip: jest.fn(), cancel: jest.fn(), setRestPlan: jest.fn() } },
        { provide: NotificationPermissionService, useValue: { status: signal('default'), requestPermission: jest.fn() } },
        { provide: ScreenWakeLockService, useValue: wakeLock },
      ],
    }).compileComponents();
  });

  // --- Pantalla siempre encendida (S4) ---

  it('holds the screen wake lock once the active session is loaded', async () => {
    activeSessionSignal.set(makeSession());
    fixture = TestBed.createComponent(TrainingSessionPage);
    fixture.detectChanges();
    await fixture.whenStable();
    await Promise.resolve();
    await Promise.resolve();

    expect(wakeLock.hold).toHaveBeenCalledTimes(1);
  });

  it('does not hold the wake lock when there is no active session', async () => {
    fixture = TestBed.createComponent(TrainingSessionPage);
    fixture.detectChanges();
    await fixture.whenStable();
    await Promise.resolve();

    expect(wakeLock.hold).not.toHaveBeenCalled();
  });

  it('frees the wake lock when leaving the session (finish, cancel or minimize)', async () => {
    activeSessionSignal.set(makeSession());
    fixture = TestBed.createComponent(TrainingSessionPage);
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.destroy();

    expect(wakeLock.release).toHaveBeenCalledTimes(1);
  });

  it('does not hold the wake lock when the page is left before the session finishes loading', async () => {
    let finishLoading!: () => void;
    mockStore.loadActive.mockReturnValue(new Promise<void>((resolve) => (finishLoading = resolve)));
    fixture = TestBed.createComponent(TrainingSessionPage);
    fixture.detectChanges();

    fixture.destroy();
    activeSessionSignal.set(makeSession());
    finishLoading();
    await Promise.resolve();
    await Promise.resolve();

    expect(wakeLock.hold).not.toHaveBeenCalled();
  });

  // --- Existing smoke tests ---

  it('renders without error when UserPreferencesService provides unit="lb"', () => {
    fixture = TestBed.createComponent(TrainingSessionPage);
    expect(() => fixture.detectChanges()).not.toThrow();
  });

  it('calls loadOnce() during ngOnInit', async () => {
    fixture = TestBed.createComponent(TrainingSessionPage);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(loadOnceSpy).toHaveBeenCalledTimes(1);
  });

  it('exposes unit signal from UserPreferencesService', () => {
    fixture = TestBed.createComponent(TrainingSessionPage);
    fixture.detectChanges();
    expect(fixture.componentInstance.unit()).toBe('lb');
  });

  // --- D-1: Header with elapsed time (V-D1-Spec-1) ---

  it('header contains formatted elapsed time from store.elapsedSeconds (V-D1-Spec-1)', async () => {
    elapsedSecondsSignal.set(125); // 2m 5s
    fixture = TestBed.createComponent(TrainingSessionPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const headerText = (fixture.nativeElement as HTMLElement).querySelector('header')?.textContent ?? '';
    // 125 seconds = 2:05 or 00:02:05
    expect(headerText).toMatch(/2:05|00:02:05/);
  });

  // --- D-1: Progress bar and sets text (V-D1-Spec-2) ---

  it('progress bar [style.width.%] reflects loggedCount/targetCount and text shows "X de Y series" (V-D1-Spec-2)', async () => {
    const exerciseId = 'ex-1';
    const exercise = makeExercise(exerciseId, 'Sentadilla');
    const exInDay = makeExerciseInDay(exerciseId, 10); // 10 target sets
    const loggedSets = Array.from({ length: 3 }, () => makeWorkedSet(exerciseId));

    mockDayRepo.getById.mockResolvedValue({ exercises: [exInDay] });
    mockExerciseRepo.getAll.mockResolvedValue([exercise]);
    activeSessionSignal.set(makeSession());
    setsByExerciseSignal.set(new Map([[exerciseId, loggedSets]]));
    workedSetsSignal.set(loggedSets);

    fixture = TestBed.createComponent(TrainingSessionPage);
    fixture.detectChanges();
    await fixture.whenStable();
    // Extra flushes for sequential async calls in init() (loadActive → refreshSets → getAll)
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('3 de 10 series');

    // Check progress bar width is 30%
    const progressBar = (fixture.nativeElement as HTMLElement).querySelector('[style*="width"]');
    expect(progressBar).not.toBeNull();
    const widthStyle = (progressBar as HTMLElement).style.width;
    expect(widthStyle).toBe('30%');
  });

  // --- D-5: PR celebration inputs wired (V-D1-Spec-3) ---

  it('PrCelebrationComponent receives exerciseName and delta after PR (V-D1-Spec-3)', async () => {
    const exerciseId = 'ex-1';
    const exercise = makeExercise(exerciseId, 'Sentadilla');
    const exInDay = makeExerciseInDay(exerciseId, 3);

    mockDayRepo.getById.mockResolvedValue({ exercises: [exInDay] });
    mockExerciseRepo.getAll.mockResolvedValue([exercise]);
    activeSessionSignal.set(makeSession());

    // Override component-level providers to inject mock LogSetUseCase
    // (component declares providers: [LogSetUseCase] so TestBed-level mock is bypassed)
    TestBed.overrideComponent(TrainingSessionPage, {
      set: {
        providers: [
          { provide: LogSetUseCase, useValue: mockLogSetUseCase },
          { provide: CompleteSessionUseCase, useValue: { execute: jest.fn() } },
          { provide: CancelSessionUseCase, useValue: { execute: jest.fn() } },
          { provide: EditWorkedSetUseCase, useValue: { execute: jest.fn() } },
          { provide: RemoveWorkedSetUseCase, useValue: { execute: jest.fn() } },
          { provide: GetProgressionTargetUseCase, useValue: { execute: jest.fn().mockResolvedValue(null) } },
          { provide: GetPreviousSessionSetsUseCase, useValue: { execute: jest.fn().mockResolvedValue([]) } },
          ProgressionTargetCalculator,
          { provide: ReorderExercisesInDayUseCase, useValue: { execute: jest.fn() } },
        ],
      },
    });

    // Previous PR: 80 kg
    mockPrRepo.getCurrentForExercise.mockResolvedValue({
      id: 'pr-1',
      exerciseId,
      trackingType: 'weight-reps',
      workedSetId: 'ws-old',
      achievedAt: new Date(),
      set: { id: 'ws-old', sessionId: 'session-1', exerciseId, type: 'weight-reps', reps: { value: 5 }, weight: { value: 80 }, isPR: true, createdAt: new Date() },
    });

    // New logged set: 85 kg, isPR = true
    mockLogSetUseCase.execute.mockResolvedValue({
      id: 'ws-new',
      sessionId: 'session-1',
      exerciseId,
      type: 'weight-reps',
      reps: { value: 5 },
      weight: { value: 85 },
      isPR: true,
      createdAt: new Date(),
    });

    fixture = TestBed.createComponent(TrainingSessionPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    // Directly populate exercisesWithData so the name lookup works synchronously
    fixture.componentInstance.exercisesWithData.set([
      { exercise: exercise as any, exerciseInDay: exInDay as any },
    ]);
    fixture.detectChanges();

    // Trigger onSetLogged
    await fixture.componentInstance.onSetLogged({
      sessionId: 'session-1',
      exerciseId,
      type: 'weight-reps',
      repsValue: 5,
      weightKgValue: 85,
    });
    fixture.detectChanges();

    // Check signals directly
    expect(fixture.componentInstance.latestPrExerciseName()).toBe('Sentadilla');
    // Preferred unit is 'lb' in this suite: 5 kg -> 11.0 lb (no hardcoded "kg").
    expect(fixture.componentInstance.latestPrDelta()).toBe('+11.0 lb');

    // Also check that PrCelebrationComponent receives the inputs
    const prComp = fixture.debugElement.query(By.directive(PrCelebrationComponent))?.componentInstance as PrCelebrationComponent | undefined;
    expect(prComp).toBeDefined();
    expect(prComp!.exerciseName()).toBe('Sentadilla');
    expect(prComp!.delta()).toBe('+11.0 lb');
  });

  it('D4: the PR of a plates exercise reaches the banner as plates, with a delta in plates (never lb)', async () => {
    const exerciseId = 'ex-plates';
    const exercise = { ...makeExercise(exerciseId, 'Prensa'), weightUnit: 'plates' as const };
    const exInDay = makeExerciseInDay(exerciseId, 3);

    mockDayRepo.getById.mockResolvedValue({ exercises: [exInDay] });
    mockExerciseRepo.getAll.mockResolvedValue([exercise]);
    activeSessionSignal.set(makeSession());

    TestBed.overrideComponent(TrainingSessionPage, {
      set: {
        providers: [
          { provide: LogSetUseCase, useValue: mockLogSetUseCase },
          { provide: CompleteSessionUseCase, useValue: { execute: jest.fn() } },
          { provide: CancelSessionUseCase, useValue: { execute: jest.fn() } },
          { provide: EditWorkedSetUseCase, useValue: { execute: jest.fn() } },
          { provide: RemoveWorkedSetUseCase, useValue: { execute: jest.fn() } },
          { provide: GetProgressionTargetUseCase, useValue: { execute: jest.fn().mockResolvedValue(null) } },
          { provide: GetPreviousSessionSetsUseCase, useValue: { execute: jest.fn().mockResolvedValue([]) } },
          ProgressionTargetCalculator,
          { provide: ReorderExercisesInDayUseCase, useValue: { execute: jest.fn() } },
        ],
      },
    });

    // Previous PR: 5 plates. The new set: 7 plates.
    mockPrRepo.getCurrentForExercise.mockResolvedValue({
      id: 'pr-1', exerciseId, trackingType: 'weight-reps', workedSetId: 'ws-old', achievedAt: new Date(),
      set: { id: 'ws-old', sessionId: 'session-1', exerciseId, type: 'weight-reps', reps: { value: 5 }, weight: { value: 5 }, isPR: true, createdAt: new Date() },
    });
    mockLogSetUseCase.execute.mockResolvedValue({
      id: 'ws-new', sessionId: 'session-1', exerciseId, type: 'weight-reps',
      reps: { value: 5 }, weight: { value: 7 }, isPR: true, createdAt: new Date(),
    });

    fixture = TestBed.createComponent(TrainingSessionPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.componentInstance.exercisesWithData.set([{ exercise: exercise as any, exerciseInDay: exInDay as any }]);
    fixture.detectChanges();

    await fixture.componentInstance.onSetLogged({
      sessionId: 'session-1', exerciseId, type: 'weight-reps', repsValue: 5, weightKgValue: 7,
    });
    fixture.detectChanges();

    expect(fixture.componentInstance.latestPrDelta()).toBe('+2 placas');
    const prComp = fixture.debugElement.query(By.directive(PrCelebrationComponent))?.componentInstance as PrCelebrationComponent;
    expect(prComp.weightUnit()).toBe('plates');
    const banner = (fixture.nativeElement as HTMLElement).querySelector('fg-pr-celebration')!.textContent ?? '';
    expect(banner).toContain('7 placas · 5 reps');
    expect(banner).not.toMatch(/\bkg\b|\blb\b/);
  });

  // --- Step-by-step: focused single-exercise view + rail ---

  const completedId = 'ex-complete';
  const incompleteId = 'ex-incomplete';

  async function arrangeTwoExercises(): Promise<void> {
    const completedExercise = makeExercise(completedId, 'Press de banca');
    const incompleteExercise = makeExercise(incompleteId, 'Remo con barra');
    const completedInDay = makeExerciseInDay(completedId, 3); // 3/3 → complete
    const incompleteInDay = makeExerciseInDay(incompleteId, 3); // 1/3 → incomplete

    mockDayRepo.getById.mockResolvedValue({ exercises: [completedInDay, incompleteInDay] });
    mockExerciseRepo.getAll.mockResolvedValue([completedExercise, incompleteExercise]);
    activeSessionSignal.set(makeSession());
    setsByExerciseSignal.set(new Map<string, unknown[]>([
      [completedId, Array.from({ length: 3 }, () => makeWorkedSet(completedId))],
      [incompleteId, [makeWorkedSet(incompleteId)]],
    ]));

    fixture = TestBed.createComponent(TrainingSessionPage);
    fixture.detectChanges();
    await fixture.whenStable();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    fixture.detectChanges();
  }

  const rowButtons = () => fixture.debugElement.queryAll(By.css('[data-exercise-row]'));
  const rowAt = (index: number) => {
    const row = rowButtons()[index];
    if (!row) throw new Error(`Expected an exercise row at index ${index}`);
    return row;
  };

  it('lists every exercise as a row and expands only the focused one with its sets', async () => {
    await arrangeTwoExercises();

    const rows = rowButtons();
    expect(rows.length).toBe(2);
    expect(rows.map((r) => r.attributes['aria-expanded'])).toEqual(['false', 'true']);

    // Only ONE exercise card is rendered (the expanded one), right under its row.
    const sessionCards = fixture.debugElement.queryAll(By.css('fg-exercise-session-card'));
    expect(sessionCards.length).toBe(1);
    expect(sessionCards[0]!.attributes['ng-reflect-expanded']).toBe('true');
    // Row and sets are one block: the card sits inside the same framed item, without its own header.
    const [, expandedItem] = fixture.debugElement.queryAll(By.css('[data-exercise-item]'));
    if (!expandedItem) throw new Error('Expected a second exercise item');
    expect(expandedItem.query(By.css('fg-exercise-session-card'))).not.toBeNull();
    expect((expandedItem.nativeElement as HTMLElement).classList).toContain('border');
    expect(sessionCards[0]!.componentInstance.embedded()).toBe(true);
  });

  it('initial focus is the first incomplete exercise', async () => {
    await arrangeTwoExercises();
    expect(fixture.componentInstance.focusedItem()?.exercise.id).toBe(incompleteId);
  });

  it('tapping a row expands that exercise (edit a past one anytime)', async () => {
    await arrangeTwoExercises();

    (rowAt(0).nativeElement as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(fixture.componentInstance.focusedItem()?.exercise.id).toBe(completedId);
    expect(rowButtons().map((r) => r.attributes['aria-expanded'])).toEqual(['true', 'false']);
  });

  it('tapping the expanded row collapses it; logging stays possible after reopening', async () => {
    await arrangeTwoExercises();

    (rowAt(1).nativeElement as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(rowButtons().map((r) => r.attributes['aria-expanded'])).toEqual(['false', 'false']);
    expect(fixture.debugElement.query(By.css('fg-exercise-session-card'))).toBeNull();

    (rowAt(1).nativeElement as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(rowAt(1).attributes['aria-expanded']).toBe('true');
  });

  // --- S4: ordenar ejercicios durante la sesión (se guarda en la rutina, S2) ---

  describe('S4: botón "Ordenar" junto a los chips', () => {
    let saveDay: jest.Mock;

    async function arrangeThree(opts: { withDeletedExercise?: boolean } = {}): Promise<void> {
      const inDay = [
        makeExerciseInDay('ex-a', 2),
        makeExerciseInDay('ex-b', 2),
        ...(opts.withDeletedExercise ? [makeExerciseInDay('ex-gone', 1)] : []),
        makeExerciseInDay('ex-c', 2),
      ];
      saveDay = jest.fn().mockResolvedValue(undefined);
      Object.assign(mockDayRepo, { save: saveDay });
      mockDayRepo.getById.mockResolvedValue({ id: 'day-1', routineId: 'routine-1', name: 'Torso', exercises: inDay });
      mockExerciseRepo.getAll.mockResolvedValue([
        makeExercise('ex-a', 'Sentadilla'),
        makeExercise('ex-b', 'Remo'),
        makeExercise('ex-c', 'Curl'),
      ]);
      activeSessionSignal.set(makeSession());
      setsByExerciseSignal.set(new Map<string, unknown[]>([
        ['ex-a', [makeWorkedSet('ex-a'), makeWorkedSet('ex-a')]],
        ['ex-b', [makeWorkedSet('ex-b')]],
      ]));

      fixture = TestBed.createComponent(TrainingSessionPage);
      await settle();
    }

    async function settle(): Promise<void> {
      fixture.detectChanges();
      await fixture.whenStable();
      for (let i = 0; i < 4; i++) await Promise.resolve();
      fixture.detectChanges();
    }

    const ordenar = (): HTMLButtonElement | null =>
      fixture.debugElement.query(By.css('button[aria-label="Ordenar ejercicios"]'))?.nativeElement ?? null;

    const handles = (): string[] =>
      fixture.debugElement
        .queryAll(By.css('[data-reorder-list] [cdkDragHandle]'))
        .map((h) => (h.nativeElement as HTMLElement).getAttribute('aria-label') ?? '');

    const chips = (): string[] =>
      fixture.debugElement
        .queryAll(By.css('[data-exercise-row]'))
        .map((c) => ((c.nativeElement as HTMLElement).textContent ?? '').replace(/\s+/g, ' ').trim());

    function drop(previousIndex: number, currentIndex: number): void {
      const list = fixture.debugElement.query(By.directive(CdkDropList)).injector.get(CdkDropList);
      list.dropped.emit({ previousIndex, currentIndex } as CdkDragDrop<unknown>);
    }

    it('"Ordenar" abre la lista con una manija por ejercicio, en el orden actual, en lugar de los chips y la tarjeta', async () => {
      await arrangeThree();
      expect(chips()).toEqual(['Sentadilla 2/2', 'Remo 1/2', 'Curl 0/2']);

      ordenar()!.click();
      fixture.detectChanges();

      expect(handles()).toEqual(['Mover Sentadilla', 'Mover Remo', 'Mover Curl']);
      expect(chips()).toEqual([]);
      expect(fixture.debugElement.query(By.css('fg-exercise-session-card'))).toBeNull();
    });

    it('al soltar guarda el orden nuevo en el día de la rutina; con "Listo" los chips muestran el orden nuevo y el foco y las series no cambian', async () => {
      await arrangeThree();
      const focusedBefore = fixture.componentInstance.focusedItem()?.exercise.id;
      ordenar()!.click();
      fixture.detectChanges();

      drop(2, 0);
      await settle();

      expect(saveDay).toHaveBeenCalledTimes(1);
      const saved = saveDay.mock.calls[0][0] as { id: string; exercises: { exerciseId: string; order: number }[] };
      expect(saved.id).toBe('day-1');
      expect(saved.exercises.map((e) => [e.exerciseId, e.order])).toEqual([['ex-c', 0], ['ex-a', 1], ['ex-b', 2]]);
      expect(handles()).toEqual(['Mover Curl', 'Mover Sentadilla', 'Mover Remo']);

      fixture.debugElement
        .queryAll(By.css('button'))
        .find((b) => ((b.nativeElement as HTMLElement).textContent ?? '').trim() === 'Listo')!
        .nativeElement.click();
      fixture.detectChanges();

      expect(chips()).toEqual(['Curl 0/2', 'Sentadilla 2/2', 'Remo 1/2']);
      expect(fixture.componentInstance.focusedItem()?.exercise.id).toBe(focusedBefore);
      expect(fixture.debugElement.query(By.css('fg-exercise-session-card'))).not.toBeNull();
    });

    it('al soltar en la misma posición no guarda nada', async () => {
      await arrangeThree();
      ordenar()!.click();
      fixture.detectChanges();

      drop(1, 1);
      await settle();

      expect(saveDay).not.toHaveBeenCalled();
    });

    it('un ejercicio borrado de la biblioteca (no se muestra en la sesión) se conserva en el día al reordenar', async () => {
      await arrangeThree({ withDeletedExercise: true });
      ordenar()!.click();
      fixture.detectChanges();

      drop(0, 2);
      await settle();

      const saved = saveDay.mock.calls[0][0] as { exercises: { exerciseId: string }[] };
      expect(saved.exercises.map((e) => e.exerciseId)).toEqual(['ex-b', 'ex-c', 'ex-a', 'ex-gone']);
    });

    it('si no se puede guardar el orden, vuelve al orden anterior y avisa', async () => {
      await arrangeThree();
      saveDay.mockRejectedValueOnce(new Error('IndexedDB'));
      const toastError = jest.spyOn(TestBed.inject(ToastService), 'error');
      ordenar()!.click();
      fixture.detectChanges();

      drop(0, 2);
      await settle();

      expect(handles()).toEqual(['Mover Sentadilla', 'Mover Remo', 'Mover Curl']);
      expect(toastError).toHaveBeenCalledWith('No se pudo cambiar el orden', 'Intentá de nuevo');
    });

    it('con un solo ejercicio no muestra "Ordenar"', async () => {
      mockDayRepo.getById.mockResolvedValue({ id: 'day-1', exercises: [makeExerciseInDay('ex-a', 2)] });
      mockExerciseRepo.getAll.mockResolvedValue([makeExercise('ex-a', 'Sentadilla')]);
      activeSessionSignal.set(makeSession());
      fixture = TestBed.createComponent(TrainingSessionPage);
      await settle();

      expect(chips()).toEqual(['Sentadilla 0/2']);
      expect(ordenar()).toBeNull();
    });
  });

  it('passes the exercise rest (or the 90 s default) and its note to the card', async () => {
    fixture = TestBed.createComponent(TrainingSessionPage);
    const withRest = { ...makeExerciseInDay('ex-a', 2), restSeconds: 180, note: 'Pausa abajo' };
    fixture.componentInstance.initLoading.set(false);
    fixture.componentInstance.exercisesWithData.set([
      { exercise: makeExercise('ex-a', 'Sentadilla') as any, exerciseInDay: withRest as any },
      { exercise: makeExercise('ex-b', 'Remo') as any, exerciseInDay: makeExerciseInDay('ex-b', 2) as any },
    ]);
    fixture.componentInstance.focus('ex-a');
    fixture.detectChanges();

    const card = () =>
      fixture.debugElement.query(By.directive(ExerciseSessionCardComponent))
        .componentInstance as ExerciseSessionCardComponent;
    expect(card().restSeconds()).toBe(180);
    expect(card().note()).toBe('Pausa abajo');

    fixture.componentInstance.focus('ex-b');
    fixture.detectChanges();
    expect(card().restSeconds()).toBe(90);
    expect(card().note()).toBeUndefined();
  });

  it('shows the default rest saved in Perfil for exercises without their own rest', () => {
    TestBed.inject(RestPreferencesService).setDefaultSeconds(150);
    fixture = TestBed.createComponent(TrainingSessionPage);
    fixture.componentInstance.initLoading.set(false);
    fixture.componentInstance.exercisesWithData.set([
      { exercise: makeExercise('ex-b', 'Remo') as any, exerciseInDay: makeExerciseInDay('ex-b', 2) as any },
    ]);
    fixture.componentInstance.focus('ex-b');
    fixture.detectChanges();

    const card = fixture.debugElement.query(By.directive(ExerciseSessionCardComponent))
      .componentInstance as ExerciseSessionCardComponent;
    expect(card.restSeconds()).toBe(150);
    localStorage.clear();
  });

  it('moves focus to the next incomplete exercise after logging its final target set', async () => {
    const firstId = 'ex-first';
    const nextId = 'ex-next';
    const firstExercise = makeExercise(firstId, 'Press de banca');
    const nextExercise = makeExercise(nextId, 'Remo con barra');
    const firstInDay = makeExerciseInDay(firstId, 1);
    const nextInDay = makeExerciseInDay(nextId, 1);

    fixture = TestBed.createComponent(TrainingSessionPage);
    fixture.componentInstance.exercisesWithData.set([
      { exercise: firstExercise as any, exerciseInDay: firstInDay as any },
      { exercise: nextExercise as any, exerciseInDay: nextInDay as any },
    ]);
    fixture.componentInstance.focus(firstId);
    const page = fixture.componentInstance as unknown as {
      focusNextIncompleteAfterLogging(exerciseId: string): void;
    };
    page.focusNextIncompleteAfterLogging(firstId);

    expect(fixture.componentInstance.focusedItem()?.exercise.id).toBe(nextId);
  });

  // --- D-1: CTA button text ---

  it('header has a "Terminar" button whose accessible name is "Terminar sesión"', () => {
    fixture = TestBed.createComponent(TrainingSessionPage);
    fixture.detectChanges();
    const header = (fixture.nativeElement as HTMLElement).querySelector('header');
    const btn = header?.querySelector<HTMLButtonElement>('button[aria-label="Terminar sesión"]');
    expect(btn).toBeTruthy();
    expect(btn!.textContent?.trim()).toBe('Terminar');
    // Only one control with that name (journeys use getByRole strict mode).
    const all = (fixture.nativeElement as HTMLElement).querySelectorAll('[aria-label="Terminar sesión"]');
    expect(all.length).toBe(1);
  });

  describe('"Terminar" asks for confirmation', () => {
    const host = () => fixture.nativeElement as HTMLElement;
    const finishBtn = () => host().querySelector<HTMLButtonElement>('button[aria-label="Terminar sesión"]')!;
    const prompt = () => host().querySelector<HTMLElement>('[data-testid="confirm-complete"]');
    const buttonByText = (text: string) =>
      Array.from(prompt()?.querySelectorAll<HTMLButtonElement>('button') ?? []).find(
        (b) => b.textContent?.trim() === text,
      );

    let completeSpy: jest.SpyInstance;

    beforeEach(async () => {
      mockDayRepo.getById.mockResolvedValue({ id: 'day-1', exercises: [makeExerciseInDay('ex-a', 3)] });
      mockExerciseRepo.getAll.mockResolvedValue([makeExercise('ex-a', 'Sentadilla')]);
      activeSessionSignal.set(makeSession());
      fixture = TestBed.createComponent(TrainingSessionPage);
      completeSpy = jest.spyOn(fixture.componentInstance, 'completeSession').mockResolvedValue();
      fixture.detectChanges();
      await fixture.whenStable();
      for (let i = 0; i < 4; i++) await Promise.resolve();
      fixture.detectChanges();
    });

    it('tapping "Terminar" shows the prompt and does not complete the session', () => {
      finishBtn().click();
      fixture.detectChanges();

      expect(prompt()?.textContent).toContain('¿Terminar el entrenamiento?');
      expect(completeSpy).not.toHaveBeenCalled();
    });

    it('the prompt is pinned inside the sticky header block', () => {
      finishBtn().click();
      fixture.detectChanges();

      expect(host().querySelector('[data-testid="session-sticky"]')!.contains(prompt())).toBe(true);
    });

    it('"Sí, terminar" completes the session', async () => {
      finishBtn().click();
      fixture.detectChanges();

      buttonByText('Sí, terminar')!.click();
      await fixture.whenStable();

      expect(completeSpy).toHaveBeenCalledTimes(1);
    });

    it('"Seguir entrenando" closes the prompt without completing', () => {
      finishBtn().click();
      fixture.detectChanges();

      buttonByText('Seguir entrenando')!.click();
      fixture.detectChanges();

      expect(prompt()).toBeNull();
      expect(completeSpy).not.toHaveBeenCalled();
    });

    it('says how many sets are still missing', () => {
      const missing = fixture.componentInstance.totalTargetCount() - fixture.componentInstance.totalLoggedCount();
      finishBtn().click();
      fixture.detectChanges();

      expect(missing).toBeGreaterThan(1);
      expect((prompt()!.textContent ?? '').replace(/\s+/g, ' ')).toContain(`Te faltan ${missing} series`);
    });

    it('opening it closes the cancel confirmation, and vice versa', () => {
      fixture.componentInstance.confirmingCancel.set(true);
      fixture.detectChanges();
      finishBtn().click();
      fixture.detectChanges();
      expect(fixture.componentInstance.confirmingCancel()).toBe(false);

      const cancelBtn = Array.from(host().querySelectorAll<HTMLButtonElement>('button')).find(
        (b) => b.textContent?.trim() === 'Cancelar entrenamiento',
      )!;
      cancelBtn.click();
      fixture.detectChanges();
      expect(prompt()).toBeNull();
    });
  });

  it('pushes /training when minimizing a live session so browser Back can reopen it', async () => {
    activeSessionSignal.set(makeSession());
    fixture = TestBed.createComponent(TrainingSessionPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const navigate = jest.spyOn(TestBed.inject(Router), 'navigate');
    const btn = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      'header button[aria-label="Minimizar sesión"]',
    );

    btn!.click();

    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith(['/training']);
  });

  it('uses only semantic Cuaderno classes (no forge-*, accent-<n>, ring-white, destructive-*)', () => {
    fixture = TestBed.createComponent(TrainingSessionPage);
    fixture.detectChanges();
    const html = (fixture.nativeElement as HTMLElement).innerHTML;
    expect(html).not.toMatch(/forge-\d|accent-\d|ring-white|destructive-\d|--pr-warm/);
  });

  // --- CC-8: No raw hex in template ---

  it('template HTML contains zero raw hex color literals (CC-8)', () => {
    fixture = TestBed.createComponent(TrainingSessionPage);
    fixture.detectChanges();
    const html = (fixture.nativeElement as HTMLElement).innerHTML;
    // Match #RGB or #RRGGBB hex patterns not preceded by alphanumeric (avoid matching class names with dashes)
    const hexMatches = html.match(/#[0-9a-fA-F]{3,6}\b/g) ?? [];
    expect(hexMatches).toHaveLength(0);
  });

  // --- P3-1: ToastService integration on completeSession failure ---
  // These tests use a separate describe with their own TestBed setup so that
  // overrideComponent is called BEFORE any inject() (Angular constraint).

  describe('completeSession() — error path (P3-1)', () => {
    let mockCompleteUseCase: { execute: jest.Mock };

    beforeEach(async () => {
      mockCompleteUseCase = { execute: jest.fn().mockRejectedValue(new Error('Network error')) };

      await TestBed.configureTestingModule({
        imports: [TrainingSessionPage],
        providers: [
          { provide: UserPreferencesService, useValue: { unit: signal('kg'), loadOnce: jest.fn().mockResolvedValue(undefined) } },
          { provide: TrainingSessionStore, useValue: {
            activeSession: signal(makeSession()),
            workedSets: signal([]),
            setsByExercise: signal(new Map()),
            loadActive: jest.fn().mockResolvedValue(undefined),
            refreshSets: jest.fn().mockResolvedValue(undefined),
            elapsedSeconds: signal(0),
          }},
          { provide: TrainingDayRepository, useValue: { getById: jest.fn().mockResolvedValue(null) } },
          { provide: ExerciseRepository, useValue: { getAll: jest.fn().mockResolvedValue([]) } },
          { provide: LogSetUseCase, useValue: { execute: jest.fn() } },
          { provide: CompleteSessionUseCase, useValue: mockCompleteUseCase },
          { provide: Router, useValue: { navigate: jest.fn() } },
          { provide: SessionRepository, useValue: { save: jest.fn(), addSetToSession: jest.fn(), getActive: jest.fn(), getById: jest.fn(), getSetsForSession: jest.fn(), getAllWorkedSetsForExercise: jest.fn().mockResolvedValue([]) } },
          { provide: PersonalRecordDetector, useValue: { detect: jest.fn().mockResolvedValue(null), isPR: jest.fn().mockReturnValue(false) } },
          { provide: EventBus, useValue: { publish: jest.fn(), subscribe: jest.fn(() => () => {}) } },
          { provide: PersonalRecordRepository, useValue: { save: jest.fn(), findCurrent: jest.fn(), findAll: jest.fn(), getCurrentForExercise: jest.fn().mockResolvedValue(null), listAll: jest.fn().mockResolvedValue([]) } },
          { provide: RestTimerService, useValue: { remaining: signal(null), start: jest.fn(), skip: jest.fn(), cancel: jest.fn(), setRestPlan: jest.fn() } },
          { provide: NotificationPermissionService, useValue: { status: signal('default'), requestPermission: jest.fn() } },
        ],
      })
        .overrideComponent(TrainingSessionPage, {
          set: {
            providers: [
              { provide: LogSetUseCase, useValue: { execute: jest.fn() } },
              { provide: CompleteSessionUseCase, useValue: mockCompleteUseCase },
              { provide: CancelSessionUseCase, useValue: { execute: jest.fn() } },
              { provide: EditWorkedSetUseCase, useValue: { execute: jest.fn() } },
              { provide: RemoveWorkedSetUseCase, useValue: { execute: jest.fn() } },
              { provide: GetProgressionTargetUseCase, useValue: { execute: jest.fn().mockResolvedValue(null) } },
              { provide: GetPreviousSessionSetsUseCase, useValue: { execute: jest.fn().mockResolvedValue([]) } },
              ProgressionTargetCalculator,
              { provide: ReorderExercisesInDayUseCase, useValue: { execute: jest.fn() } },
            ],
          },
        })
        .compileComponents();
    });

    it('calls toast.error() when completeSession use case rejects', async () => {
      const toastService = TestBed.inject(ToastService);
      const errorSpy = jest.spyOn(toastService, 'error');

      fixture = TestBed.createComponent(TrainingSessionPage);
      fixture.detectChanges();
      await fixture.whenStable();

      await fixture.componentInstance.completeSession();

      expect(errorSpy).toHaveBeenCalledWith(
        'No se pudo completar la sesión',
        'Intentá de nuevo',
      );
    });

    it('re-enables the completing button after completeSession failure', async () => {
      fixture = TestBed.createComponent(TrainingSessionPage);
      fixture.detectChanges();
      await fixture.whenStable();

      await fixture.componentInstance.completeSession();

      expect(fixture.componentInstance.completing()).toBe(false);
    });
  });

  // P3-5: initLoading skeleton
  describe('initLoading skeleton (P3-5)', () => {
    it('shows fg-skeleton for the exercise-list area while initLoading is true', () => {
      // By default mockDayRepo.getById hangs (resolves to null synchronously but
      // the effect flushes after detectChanges). We test that on first detectChanges,
      // before init() resolves, the skeleton is visible.
      fixture = TestBed.createComponent(TrainingSessionPage);
      // Set initLoading manually to test the template branch
      fixture.componentInstance.initLoading.set(true);
      fixture.detectChanges();

      const skeleton = fixture.debugElement.query(By.directive(FgSkeletonComponent));
      expect(skeleton).not.toBeNull();
    });

    it('hides fg-skeleton after init() completes (initLoading false)', async () => {
      activeSessionSignal.set(makeSession());
      mockDayRepo.getById.mockResolvedValue({ exercises: [], name: 'Test' });

      fixture = TestBed.createComponent(TrainingSessionPage);
      fixture.detectChanges();
      await fixture.whenStable();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
      fixture.detectChanges();

      expect(fixture.componentInstance.initLoading()).toBe(false);
      const skeleton = fixture.debugElement.query(By.directive(FgSkeletonComponent));
      expect(skeleton).toBeNull();
    });

    it('completing signal remains independent of initLoading (P3-5 no regression)', async () => {
      fixture = TestBed.createComponent(TrainingSessionPage);
      fixture.detectChanges();

      // completing should start false regardless of initLoading
      expect(fixture.componentInstance.completing()).toBe(false);
    });
  });

  // P3-3: toast.error shown when onSetLogged rejects
  describe('onSetLogged() — error path (P3-3)', () => {
    let mockLogSetRejecting: { execute: jest.Mock };

    beforeEach(async () => {
      mockLogSetRejecting = { execute: jest.fn().mockRejectedValue(new Error('write error')) };

      await TestBed.configureTestingModule({
        imports: [TrainingSessionPage],
        providers: [
          { provide: UserPreferencesService, useValue: { unit: signal('kg'), loadOnce: jest.fn().mockResolvedValue(undefined) } },
          { provide: TrainingSessionStore, useValue: {
            activeSession: signal(makeSession()),
            workedSets: signal([]),
            setsByExercise: signal(new Map()),
            loadActive: jest.fn().mockResolvedValue(undefined),
            refreshSets: jest.fn().mockResolvedValue(undefined),
            elapsedSeconds: signal(0),
          }},
          { provide: TrainingDayRepository, useValue: { getById: jest.fn().mockResolvedValue(null) } },
          { provide: ExerciseRepository, useValue: { getAll: jest.fn().mockResolvedValue([]) } },
          { provide: LogSetUseCase, useValue: mockLogSetRejecting },
          { provide: CompleteSessionUseCase, useValue: { execute: jest.fn() } },
          { provide: Router, useValue: { navigate: jest.fn() } },
          { provide: SessionRepository, useValue: { save: jest.fn(), addSetToSession: jest.fn(), getActive: jest.fn(), getById: jest.fn(), getSetsForSession: jest.fn(), getAllWorkedSetsForExercise: jest.fn().mockResolvedValue([]) } },
          { provide: PersonalRecordDetector, useValue: { detect: jest.fn().mockResolvedValue(null), isPR: jest.fn().mockReturnValue(false) } },
          { provide: EventBus, useValue: { publish: jest.fn(), subscribe: jest.fn(() => () => {}) } },
          { provide: PersonalRecordRepository, useValue: { save: jest.fn(), findCurrent: jest.fn(), findAll: jest.fn(), getCurrentForExercise: jest.fn().mockResolvedValue(null), listAll: jest.fn().mockResolvedValue([]) } },
          { provide: RestTimerService, useValue: { remaining: signal(null), start: jest.fn(), skip: jest.fn(), cancel: jest.fn(), setRestPlan: jest.fn() } },
          { provide: NotificationPermissionService, useValue: { status: signal('default'), requestPermission: jest.fn() } },
        ],
      })
        .overrideComponent(TrainingSessionPage, {
          set: {
            providers: [
              { provide: LogSetUseCase, useValue: mockLogSetRejecting },
              { provide: CompleteSessionUseCase, useValue: { execute: jest.fn() } },
              { provide: CancelSessionUseCase, useValue: { execute: jest.fn() } },
              { provide: EditWorkedSetUseCase, useValue: { execute: jest.fn() } },
              { provide: RemoveWorkedSetUseCase, useValue: { execute: jest.fn() } },
              { provide: GetProgressionTargetUseCase, useValue: { execute: jest.fn().mockResolvedValue(null) } },
              { provide: GetPreviousSessionSetsUseCase, useValue: { execute: jest.fn().mockResolvedValue([]) } },
              ProgressionTargetCalculator,
              { provide: ReorderExercisesInDayUseCase, useValue: { execute: jest.fn() } },
            ],
          },
        })
        .compileComponents();
    });

    it('calls toast.error() when onSetLogged use case rejects (P3-3)', async () => {
      const toastService = TestBed.inject(ToastService);
      const errorSpy = jest.spyOn(toastService, 'error');

      fixture = TestBed.createComponent(TrainingSessionPage);
      fixture.detectChanges();
      await fixture.whenStable();

      await fixture.componentInstance.onSetLogged({
        sessionId: 'session-1',
        exerciseId: 'ex-1',
        type: 'weight-reps',
        repsValue: 5,
        weightKgValue: 80,
      });

      expect(errorSpy).toHaveBeenCalledWith('No se pudo guardar la serie', 'Intentá de nuevo');
    });
  });

  // ── Cancelar entrenamiento desde la sesión ─────────────────────────────────

  describe('cancelSession() — flujo de cancelar', () => {
    let mockCancelUseCase: { execute: jest.Mock };
    let mockRestTimer: { remaining: ReturnType<typeof signal<null>>; start: jest.Mock; skip: jest.Mock; cancel: jest.Mock; setRestPlan: jest.Mock };
    let mockStoreWithSession: typeof mockStore & { clear: jest.Mock };
    let up: jest.Mock;

    beforeEach(async () => {
      mockCancelUseCase = { execute: jest.fn().mockResolvedValue(undefined) };
      mockRestTimer = { remaining: signal(null), start: jest.fn(), skip: jest.fn(), cancel: jest.fn(), setRestPlan: jest.fn() };
      mockStoreWithSession = {
        activeSession: signal(makeSession()),
        workedSets: signal([]),
        setsByExercise: signal(new Map()),
        loadActive: jest.fn().mockResolvedValue(undefined),
        refreshSets: jest.fn().mockResolvedValue(undefined),
        elapsedSeconds: signal(0),
        clear: jest.fn(),
      };
      up = jest.fn().mockResolvedValue(true);

      await TestBed.configureTestingModule({
        imports: [TrainingSessionPage],
        providers: [
          { provide: UserPreferencesService, useValue: { unit: signal('kg'), loadOnce: jest.fn().mockResolvedValue(undefined) } },
          { provide: TrainingSessionStore, useValue: mockStoreWithSession },
          { provide: TrainingDayRepository, useValue: { getById: jest.fn().mockResolvedValue(null) } },
          { provide: ExerciseRepository, useValue: { getAll: jest.fn().mockResolvedValue([]) } },
          { provide: LogSetUseCase, useValue: { execute: jest.fn() } },
          { provide: CompleteSessionUseCase, useValue: { execute: jest.fn() } },
          { provide: UpNavigationService, useValue: { up } },
          { provide: SessionRepository, useValue: { save: jest.fn(), addSetToSession: jest.fn(), getActive: jest.fn(), getById: jest.fn(), getSetsForSession: jest.fn().mockResolvedValue([]), getAllWorkedSetsForExercise: jest.fn().mockResolvedValue([]) } },
          { provide: PersonalRecordDetector, useValue: { detect: jest.fn().mockResolvedValue(null), isPR: jest.fn().mockReturnValue(false) } },
          { provide: EventBus, useValue: { publish: jest.fn(), subscribe: jest.fn(() => () => {}) } },
          { provide: PersonalRecordRepository, useValue: { save: jest.fn(), getCurrentForExercise: jest.fn().mockResolvedValue(null), listAll: jest.fn().mockResolvedValue([]), existsByExerciseId: jest.fn().mockResolvedValue(false), deleteByWorkedSetIds: jest.fn().mockResolvedValue(undefined) } },
          { provide: RestTimerService, useValue: mockRestTimer },
          { provide: NotificationPermissionService, useValue: { status: signal('default'), requestPermission: jest.fn() } },
        ],
      })
        .overrideComponent(TrainingSessionPage, {
          set: {
            providers: [
              { provide: LogSetUseCase, useValue: { execute: jest.fn() } },
              { provide: CompleteSessionUseCase, useValue: { execute: jest.fn() } },
              { provide: CancelSessionUseCase, useValue: mockCancelUseCase },
              { provide: EditWorkedSetUseCase, useValue: { execute: jest.fn() } },
              { provide: RemoveWorkedSetUseCase, useValue: { execute: jest.fn() } },
              { provide: GetProgressionTargetUseCase, useValue: { execute: jest.fn().mockResolvedValue(null) } },
              { provide: GetPreviousSessionSetsUseCase, useValue: { execute: jest.fn().mockResolvedValue([]) } },
              ProgressionTargetCalculator,
              { provide: ReorderExercisesInDayUseCase, useValue: { execute: jest.fn() } },
            ],
          },
        })
        .compileComponents();
    });

    it('template shows "Cancelar entrenamiento" button', () => {
      fixture = TestBed.createComponent(TrainingSessionPage);
      fixture.detectChanges();
      const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
      expect(text).toContain('Cancelar entrenamiento');
    });

    it('the header is pinned at the top in a sticky wrapper (follows scroll)', () => {
      fixture = TestBed.createComponent(TrainingSessionPage);
      fixture.detectChanges();
      const sticky = (fixture.nativeElement as HTMLElement).querySelector(
        '[data-testid="session-sticky"]',
      );
      expect(sticky).toBeTruthy();
      expect((sticky as HTMLElement).classList.contains('sticky')).toBe(true);
      expect(sticky!.querySelector('header')).toBeTruthy();
    });

    it('rest timer is pinned at the bottom, out of the top block, so it never pushes the content down', () => {
      fixture = TestBed.createComponent(TrainingSessionPage);
      fixture.detectChanges();
      const host = fixture.nativeElement as HTMLElement;
      const bottom = host.querySelector<HTMLElement>('[data-testid="session-bottom"]');
      expect(bottom).toBeTruthy();
      expect(bottom!.classList.contains('sticky')).toBe(true);
      expect(bottom!.classList.contains('bottom-0')).toBe(true);
      expect(bottom!.querySelector('fg-rest-timer')).toBeTruthy();
      expect(host.querySelector('[data-testid="session-sticky"] fg-rest-timer')).toBeNull();
    });

    it('shows confirmation prompt after clicking "Cancelar entrenamiento"', () => {
      fixture = TestBed.createComponent(TrainingSessionPage);
      fixture.detectChanges();
      fixture.componentInstance.confirmingCancel.set(true);
      fixture.detectChanges();
      const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
      expect(text).toContain('¿Seguro?');
    });

    it('cancelSession() calls use case, clear(), restTimer.cancel() and navigates to /training', async () => {
      fixture = TestBed.createComponent(TrainingSessionPage);
      fixture.detectChanges();
      await fixture.whenStable();

      await fixture.componentInstance.cancelSession();

      expect(mockCancelUseCase.execute).toHaveBeenCalledWith({ sessionId: 'session-1' });
      expect(mockRestTimer.cancel).toHaveBeenCalled();
      expect(mockStoreWithSession.clear).toHaveBeenCalled();
      expect(up).toHaveBeenCalledWith();
    });

    it('cancelSession() shows toast and re-enables button on error', async () => {
      mockCancelUseCase.execute.mockRejectedValue(new Error('DB error'));
      const toastService = TestBed.inject(ToastService);
      const errorSpy = jest.spyOn(toastService, 'error');

      fixture = TestBed.createComponent(TrainingSessionPage);
      fixture.detectChanges();
      await fixture.whenStable();

      await fixture.componentInstance.cancelSession();

      expect(errorSpy).toHaveBeenCalledWith(
        'No se pudo cancelar el entrenamiento',
        'Intentá de nuevo',
      );
      expect(fixture.componentInstance.cancelling()).toBe(false);
    });
  });

  // ── Doble progresión (slice 1: mostrar objetivo) ──────────────────────────

  describe('progression target wiring', () => {
    let mockGetProgressionTarget: { execute: jest.Mock };

    beforeEach(async () => {
      mockGetProgressionTarget = { execute: jest.fn().mockResolvedValue(null) };

      await TestBed.configureTestingModule({
        imports: [TrainingSessionPage],
        providers: [
          { provide: UserPreferencesService, useValue: { unit: signal('kg'), loadOnce: jest.fn().mockResolvedValue(undefined) } },
          { provide: TrainingSessionStore, useValue: {
            activeSession: signal(makeSession()),
            workedSets: signal([]),
            setsByExercise: signal(new Map()),
            loadActive: jest.fn().mockResolvedValue(undefined),
            refreshSets: jest.fn().mockResolvedValue(undefined),
            elapsedSeconds: signal(0),
          }},
          { provide: TrainingDayRepository, useValue: { getById: jest.fn().mockResolvedValue(null) } },
          { provide: ExerciseRepository, useValue: { getAll: jest.fn().mockResolvedValue([]) } },
          { provide: LogSetUseCase, useValue: { execute: jest.fn() } },
          { provide: CompleteSessionUseCase, useValue: { execute: jest.fn() } },
          { provide: Router, useValue: { navigate: jest.fn() } },
          { provide: SessionRepository, useValue: { save: jest.fn(), addSetToSession: jest.fn(), getActive: jest.fn(), getById: jest.fn(), getSetsForSession: jest.fn().mockResolvedValue([]), getAllWorkedSetsForExercise: jest.fn().mockResolvedValue([]) } },
          { provide: PersonalRecordDetector, useValue: { isPR: jest.fn().mockReturnValue(false) } },
          { provide: EventBus, useValue: { publish: jest.fn(), subscribe: jest.fn(() => () => {}) } },
          { provide: PersonalRecordRepository, useValue: { save: jest.fn(), getCurrentForExercise: jest.fn().mockResolvedValue(null), listAll: jest.fn().mockResolvedValue([]) } },
          { provide: RestTimerService, useValue: { remaining: signal(null), start: jest.fn(), skip: jest.fn(), cancel: jest.fn(), setRestPlan: jest.fn() } },
          { provide: NotificationPermissionService, useValue: { status: signal('default'), requestPermission: jest.fn() } },
        ],
      })
        .overrideComponent(TrainingSessionPage, {
          set: {
            providers: [
              { provide: LogSetUseCase, useValue: { execute: jest.fn() } },
              { provide: CompleteSessionUseCase, useValue: { execute: jest.fn() } },
              { provide: CancelSessionUseCase, useValue: { execute: jest.fn() } },
              { provide: EditWorkedSetUseCase, useValue: { execute: jest.fn() } },
              { provide: RemoveWorkedSetUseCase, useValue: { execute: jest.fn() } },
              { provide: GetProgressionTargetUseCase, useValue: mockGetProgressionTarget },
              { provide: GetPreviousSessionSetsUseCase, useValue: { execute: jest.fn().mockResolvedValue([]) } },
              ProgressionTargetCalculator,
              { provide: ReorderExercisesInDayUseCase, useValue: { execute: jest.fn() } },
            ],
          },
        })
        .compileComponents();
    });

    it('progressionTargetData signal starts as null', () => {
      fixture = TestBed.createComponent(TrainingSessionPage);
      fixture.detectChanges();
      expect(fixture.componentInstance.progressionTargetData()).toBeNull();
    });

    it('exposes progressionTargetData signal on the component', () => {
      fixture = TestBed.createComponent(TrainingSessionPage);
      fixture.detectChanges();
      expect(typeof fixture.componentInstance.progressionTargetData).toBe('function');
    });

    it('effect populates progressionTargetData with the use case result when an exercise is focused', async () => {
      const exerciseId = 'ex-1';
      const exercise = makeExercise(exerciseId, 'Sentadilla');
      const exInDay = {
        exerciseId,
        targetSets: [{ type: 'weight-reps', reps: 8, weightKg: 70 }],
      };
      const targetObj = { weightKg: 82.5, reps: 8, previousBest: { weightKg: 80, reps: 8 } };
      mockGetProgressionTarget.execute.mockResolvedValue(targetObj);

      fixture = TestBed.createComponent(TrainingSessionPage);
      fixture.componentInstance.exercisesWithData.set([
        { exercise: exercise as any, exerciseInDay: exInDay as any },
      ]);
      fixture.detectChanges();
      await fixture.whenStable();
      await Promise.resolve();
      fixture.detectChanges();

      expect(fixture.componentInstance.progressionTargetData()).toEqual(targetObj);
    });
  });

  // ── Prefill con lo hecho la última vez ─────────────────────────────────────

  describe('previous session sets wiring', () => {
    let mockGetPreviousSets: { execute: jest.Mock };

    beforeEach(async () => {
      mockGetPreviousSets = { execute: jest.fn().mockResolvedValue([]) };

      await TestBed.configureTestingModule({
        imports: [TrainingSessionPage],
        providers: [
          { provide: UserPreferencesService, useValue: { unit: signal('kg'), loadOnce: jest.fn().mockResolvedValue(undefined) } },
          { provide: TrainingSessionStore, useValue: {
            activeSession: signal(makeSession()),
            workedSets: signal([]),
            setsByExercise: signal(new Map()),
            loadActive: jest.fn().mockResolvedValue(undefined),
            refreshSets: jest.fn().mockResolvedValue(undefined),
            elapsedSeconds: signal(0),
          }},
          { provide: TrainingDayRepository, useValue: { getById: jest.fn().mockResolvedValue(null) } },
          { provide: ExerciseRepository, useValue: { getAll: jest.fn().mockResolvedValue([]) } },
          { provide: LogSetUseCase, useValue: { execute: jest.fn() } },
          { provide: CompleteSessionUseCase, useValue: { execute: jest.fn() } },
          { provide: Router, useValue: { navigate: jest.fn() } },
          { provide: SessionRepository, useValue: { save: jest.fn(), addSetToSession: jest.fn(), getActive: jest.fn(), getById: jest.fn(), getSetsForSession: jest.fn().mockResolvedValue([]), getAllWorkedSetsForExercise: jest.fn().mockResolvedValue([]) } },
          { provide: PersonalRecordDetector, useValue: { isPR: jest.fn().mockReturnValue(false) } },
          { provide: EventBus, useValue: { publish: jest.fn(), subscribe: jest.fn(() => () => {}) } },
          { provide: PersonalRecordRepository, useValue: { save: jest.fn(), getCurrentForExercise: jest.fn().mockResolvedValue(null), listAll: jest.fn().mockResolvedValue([]) } },
          { provide: RestTimerService, useValue: { remaining: signal(null), start: jest.fn(), skip: jest.fn(), cancel: jest.fn(), setRestPlan: jest.fn() } },
          { provide: NotificationPermissionService, useValue: { status: signal('default'), requestPermission: jest.fn() } },
        ],
      })
        .overrideComponent(TrainingSessionPage, {
          set: {
            providers: [
              { provide: LogSetUseCase, useValue: { execute: jest.fn() } },
              { provide: CompleteSessionUseCase, useValue: { execute: jest.fn() } },
              { provide: CancelSessionUseCase, useValue: { execute: jest.fn() } },
              { provide: EditWorkedSetUseCase, useValue: { execute: jest.fn() } },
              { provide: RemoveWorkedSetUseCase, useValue: { execute: jest.fn() } },
              { provide: GetProgressionTargetUseCase, useValue: { execute: jest.fn().mockResolvedValue(null) } },
              { provide: GetPreviousSessionSetsUseCase, useValue: mockGetPreviousSets },
              ProgressionTargetCalculator,
              { provide: ReorderExercisesInDayUseCase, useValue: { execute: jest.fn() } },
            ],
          },
        })
        .compileComponents();
    });

    it('previousSessionSets signal starts empty', () => {
      fixture = TestBed.createComponent(TrainingSessionPage);
      fixture.detectChanges();
      expect(fixture.componentInstance.previousSessionSets()).toEqual([]);
    });

    it('effect populates previousSessionSets with the use case result when an exercise is focused', async () => {
      const exerciseId = 'ex-1';
      const exercise = makeExercise(exerciseId, 'Sentadilla');
      const exInDay = {
        exerciseId,
        targetSets: [{ type: 'weight-reps', reps: 8, weightKg: 70 }],
      };
      const previousSets = [
        {
          id: 'p-0', sessionId: 's-prev', exerciseId, targetSetIndex: 0,
          type: 'weight-reps', reps: { value: 8 }, weight: { value: 20 },
          isPR: false, createdAt: new Date('2026-02-08'),
        },
      ];
      mockGetPreviousSets.execute.mockResolvedValue(previousSets);

      fixture = TestBed.createComponent(TrainingSessionPage);
      fixture.componentInstance.exercisesWithData.set([
        { exercise: exercise as any, exerciseInDay: exInDay as any },
      ]);
      fixture.detectChanges();
      await fixture.whenStable();
      await Promise.resolve();
      fixture.detectChanges();

      expect(mockGetPreviousSets.execute).toHaveBeenCalledWith(exerciseId, 'session-1');
      expect(fixture.componentInstance.previousSessionSets()).toEqual(previousSets);
    });
  });

  // ── Editar / borrar sets pasados (slice 2) ─────────────────────────────────

  describe('editar/borrar sets pasados', () => {
    let mockEditUseCase: { execute: jest.Mock };
    let mockRemoveUseCase: { execute: jest.Mock };

    beforeEach(async () => {
      mockEditUseCase = { execute: jest.fn().mockResolvedValue(undefined) };
      mockRemoveUseCase = { execute: jest.fn().mockResolvedValue(undefined) };

      await TestBed.configureTestingModule({
        imports: [TrainingSessionPage],
        providers: [
          { provide: UserPreferencesService, useValue: { unit: signal('kg'), loadOnce: jest.fn().mockResolvedValue(undefined) } },
          { provide: TrainingSessionStore, useValue: {
            activeSession: signal(makeSession()),
            workedSets: signal([]),
            setsByExercise: signal(new Map()),
            loadActive: jest.fn().mockResolvedValue(undefined),
            refreshSets: jest.fn().mockResolvedValue(undefined),
            elapsedSeconds: signal(0),
          }},
          { provide: TrainingDayRepository, useValue: { getById: jest.fn().mockResolvedValue(null) } },
          { provide: ExerciseRepository, useValue: { getAll: jest.fn().mockResolvedValue([]) } },
          { provide: LogSetUseCase, useValue: { execute: jest.fn() } },
          { provide: CompleteSessionUseCase, useValue: { execute: jest.fn() } },
          { provide: Router, useValue: { navigate: jest.fn() } },
          { provide: SessionRepository, useValue: { save: jest.fn(), addSetToSession: jest.fn(), getActive: jest.fn(), getById: jest.fn(), getSetsForSession: jest.fn().mockResolvedValue([]), getAllWorkedSetsForExercise: jest.fn().mockResolvedValue([]) } },
          { provide: PersonalRecordDetector, useValue: { detect: jest.fn().mockResolvedValue(null), isPR: jest.fn().mockReturnValue(false) } },
          { provide: EventBus, useValue: { publish: jest.fn(), subscribe: jest.fn(() => () => {}) } },
          { provide: PersonalRecordRepository, useValue: { save: jest.fn(), getCurrentForExercise: jest.fn().mockResolvedValue(null), listAll: jest.fn().mockResolvedValue([]) } },
          { provide: RestTimerService, useValue: { remaining: signal(null), start: jest.fn(), skip: jest.fn(), cancel: jest.fn(), setRestPlan: jest.fn() } },
          { provide: NotificationPermissionService, useValue: { status: signal('default'), requestPermission: jest.fn() } },
        ],
      })
        .overrideComponent(TrainingSessionPage, {
          set: {
            providers: [
              { provide: LogSetUseCase, useValue: { execute: jest.fn() } },
              { provide: CompleteSessionUseCase, useValue: { execute: jest.fn() } },
              { provide: CancelSessionUseCase, useValue: { execute: jest.fn() } },
              { provide: EditWorkedSetUseCase, useValue: mockEditUseCase },
              { provide: RemoveWorkedSetUseCase, useValue: mockRemoveUseCase },
              { provide: GetProgressionTargetUseCase, useValue: { execute: jest.fn().mockResolvedValue(null) } },
              { provide: GetPreviousSessionSetsUseCase, useValue: { execute: jest.fn().mockResolvedValue([]) } },
              ProgressionTargetCalculator,
              { provide: ReorderExercisesInDayUseCase, useValue: { execute: jest.fn() } },
            ],
          },
        })
        .compileComponents();
    });

    const updatedSet = {
      id: 'ws-1', sessionId: 'session-1', exerciseId: 'ex-1',
      type: 'weight-reps', reps: { value: 12 }, weight: { value: 100 },
      isPR: false, createdAt: new Date(),
    } as unknown as WorkedSet;

    it('onWorkedSetEdited llama editWorkedSetUseCase con sessionId y el set actualizado', async () => {
      fixture = TestBed.createComponent(TrainingSessionPage);
      fixture.detectChanges();
      await fixture.whenStable();

      await fixture.componentInstance.onWorkedSetEdited(updatedSet);

      expect(mockEditUseCase.execute).toHaveBeenCalledWith({ sessionId: 'session-1', updatedSet });
    });

    it('onWorkedSetEdited muestra toast.error cuando el use case rechaza', async () => {
      mockEditUseCase.execute.mockRejectedValue(new Error('db'));
      const errorSpy = jest.spyOn(TestBed.inject(ToastService), 'error');

      fixture = TestBed.createComponent(TrainingSessionPage);
      fixture.detectChanges();
      await fixture.whenStable();

      await fixture.componentInstance.onWorkedSetEdited(updatedSet);

      expect(errorSpy).toHaveBeenCalledWith('No se pudo editar la serie', 'Intentá de nuevo');
    });

    it('onWorkedSetRemoved llama removeWorkedSetUseCase con sessionId y setId', async () => {
      fixture = TestBed.createComponent(TrainingSessionPage);
      fixture.detectChanges();
      await fixture.whenStable();

      await fixture.componentInstance.onWorkedSetRemoved('ws-1');

      expect(mockRemoveUseCase.execute).toHaveBeenCalledWith({ sessionId: 'session-1', setId: 'ws-1' });
    });

    it('onWorkedSetRemoved muestra toast.error cuando el use case rechaza', async () => {
      mockRemoveUseCase.execute.mockRejectedValue(new Error('db'));
      const errorSpy = jest.spyOn(TestBed.inject(ToastService), 'error');

      fixture = TestBed.createComponent(TrainingSessionPage);
      fixture.detectChanges();
      await fixture.whenStable();

      await fixture.componentInstance.onWorkedSetRemoved('ws-1');

      expect(errorSpy).toHaveBeenCalledWith('No se pudo borrar la serie', 'Intentá de nuevo');
    });
  });
});
