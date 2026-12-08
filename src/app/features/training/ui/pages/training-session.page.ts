import { Component, OnDestroy, OnInit, inject, signal, computed, effect } from '@angular/core';
import { NgClass } from '@angular/common';
import { Router } from '@angular/router';
import {
  CdkDrag,
  CdkDragHandle,
  CdkDragPlaceholder,
  CdkDragPreview,
  CdkDropList,
  moveItemInArray,
  type CdkDragDrop,
} from '@angular/cdk/drag-drop';
import { Exercise } from '../../../exercises/domain/exercise.entity';
import { ExerciseInDay } from '../../../routines/domain/training-day.entity';
import { TrainingDayRepository } from '../../../routines/domain/training-day.repository';
import { ReorderExercisesInDayUseCase } from '../../../routines/domain/use-cases/reorder-exercises-in-day.use-case';
import { ExerciseRepository } from '../../../exercises/domain/exercise.repository';
import { LogSetUseCase, LogSetInput } from '../../domain/use-cases/log-set.use-case';
import { CompleteSessionUseCase } from '../../domain/use-cases/complete-session.use-case';
import { CancelSessionUseCase } from '../../domain/use-cases/cancel-session.use-case';
import { EditWorkedSetUseCase } from '../../domain/use-cases/edit-worked-set.use-case';
import { RemoveWorkedSetUseCase } from '../../domain/use-cases/remove-worked-set.use-case';
import { GetProgressionTargetUseCase } from '../../domain/use-cases/get-progression-target.use-case';
import { GetPreviousSessionSetsUseCase } from '../../domain/use-cases/get-previous-session-sets.use-case';
import {
  ProgressionTargetCalculator,
  ProgressionTarget,
} from '../../domain/services/progression-target-calculator';
import { TrainingSessionStore } from '../services/training-session.store';
import { RestTimerService } from '../services/rest-timer.service';
import { UpNavigationService } from '@shell/navigation/up-navigation.service';
import { RestPreferencesService } from '@core/rest-preferences/rest-preferences.service';
import { ScreenWakeLockService } from '@core/wake-lock/screen-wake-lock.service';
import { ExerciseSessionCardComponent } from '../components/exercise-session-card.component';
import { RestTimerComponent } from '../components/rest-timer.component';
import { PrCelebrationComponent } from '../components/pr-celebration.component';
import { WorkedSet } from '../../domain/worked-set';
import { UserPreferencesService } from '@core/profile/user-preferences.service';
import { PersonalRecordRepository } from '@core/shared/domain/ports/personal-record.repository';
import { PersonalRecord } from '@features/progress/domain/entities/personal-record.entity';
import { FgButtonComponent, FgCardComponent, FgSkeletonComponent } from '@core/shared/ui';
import { FgIconComponent } from '@core/shared/ui';
import { ToastService } from '@core/shared/ui';
import { DisplayWeightPipe } from '@core/shared/ui/pipes/display-weight.pipe';
import type { WeightUnit } from '@core/shared/domain/weight-unit';
import { formatPlates } from '@core/shared/ui/format-plates';

interface ExerciseWithData {
  exercise: Exercise;
  exerciseInDay: ExerciseInDay;
}

/** Format elapsed seconds as M:SS or H:MM:SS */
function formatHMS(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  if (h > 0) {
    const hh = String(h).padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  }
  return `${m}:${ss}`;
}

@Component({
  selector: 'fg-training-session-page',
  standalone: true,
  imports: [
    NgClass,
    ExerciseSessionCardComponent,
    RestTimerComponent,
    PrCelebrationComponent,
    FgButtonComponent,
    FgIconComponent,
    FgCardComponent,
    FgSkeletonComponent,
    CdkDropList,
    CdkDrag,
    CdkDragHandle,
    CdkDragPlaceholder,
    CdkDragPreview,
  ],
  providers: [
    LogSetUseCase,
    CompleteSessionUseCase,
    CancelSessionUseCase,
    EditWorkedSetUseCase,
    RemoveWorkedSetUseCase,
    GetProgressionTargetUseCase,
    GetPreviousSessionSetsUseCase,
    ProgressionTargetCalculator,
    ReorderExercisesInDayUseCase,
  ],
  template: `
    <div class="min-h-screen bg-page text-ink flex flex-col">
      <!-- Header + rest timer pinned together so the timer follows the scroll -->
      <div class="sticky top-0 z-10" data-testid="session-sticky">
      <header class="bg-surface border-b border-line">
        <div class="flex items-center gap-2 h-[60px] pl-1.5 pr-3">
          <button type="button"
                  class="w-11 h-11 flex items-center justify-center rounded-[10px] text-ink cursor-pointer"
                  (click)="goBack()" aria-label="Minimizar sesión">
            <fg-icon name="chevron-down" [size]="22"></fg-icon>
          </button>
          <div class="flex-1 min-w-0 flex flex-col">
            <span class="text-[15px] leading-5 font-semibold truncate">{{ dayLabel() }}</span>
            <span class="font-mono tabular-nums text-[12px] leading-4 text-ink-2">
              {{ formattedElapsed() }} · {{ totalLoggedCount() }} de {{ totalTargetCount() }} series
            </span>
          </div>
          <button fg-button variant="primary" size="md" aria-label="Terminar sesión"
                  (click)="askToComplete()" [disabled]="completing() || cancelling()">
            {{ completing() ? 'Guardando…' : 'Terminar' }}
          </button>
        </div>
        <!-- Progress bar -->
        <div class="h-[3px] bg-empty overflow-hidden">
          <div class="h-full bg-accent transition-[width] duration-300"
               [style.width.%]="progressPct()">
          </div>
        </div>
      </header>

      <!-- Finish confirmation — pinned with the header so it shows wherever you scrolled -->
      @if (confirmingComplete()) {
        <div class="bg-surface border-b border-line px-3 py-3 flex flex-col gap-2"
             role="alertdialog" aria-labelledby="confirm-complete-title"
             data-testid="confirm-complete">
          <span id="confirm-complete-title" class="t-body-sm text-ink">
            ¿Terminar el entrenamiento?
            @if (missingSetsCount() > 0) {
              <span class="text-ink-2">
                Te {{ missingSetsCount() === 1 ? 'falta' : 'faltan' }} {{ missingSetsCount() }}
                {{ missingSetsCount() === 1 ? 'serie' : 'series' }}.
              </span>
            }
          </span>
          <div class="flex gap-2">
            <button fg-button variant="secondary" size="sm" class="flex-1"
                    (click)="confirmingComplete.set(false)" [disabled]="completing()">
              Seguir entrenando
            </button>
            <button fg-button variant="primary" size="sm" class="flex-1"
                    (click)="completeSession()" [disabled]="completing()">
              {{ completing() ? 'Guardando…' : 'Sí, terminar' }}
            </button>
          </div>
        </div>
      }
      </div>

      <!-- Scroll area -->
      <main class="flex-1 overflow-y-auto px-3 pb-24 pt-3 flex flex-col gap-3">
        <!-- PR celebration -->
        @if (prVisible() && latestPrSet()) {
          <fg-pr-celebration
            [visible]="prVisible()"
            [set]="latestPrSet()"
            [unit]="unit()"
            [weightUnit]="latestPrWeightUnit()"
            [exerciseName]="latestPrExerciseName()"
            [delta]="latestPrDelta()"
            (dismissed)="dismissPr()">
          </fg-pr-celebration>
        }

        <!-- Exercise list: one expandable row per exercise -->
        @if (initLoading()) {
          <fg-card>
            <fg-skeleton [height]="72"></fg-skeleton>
          </fg-card>
          <fg-card>
            <fg-skeleton [height]="72"></fg-skeleton>
          </fg-card>
        }
        @if (!initLoading()) {
          @if (exercisesWithData().length > 0) {
            @if (reordering()) {
              <!-- Ordenar: drag the ≡ handles. The new order is saved in the routine day (S2). -->
              <fg-card [padding]="0" data-reorder-list>
                <div class="flex items-center justify-between h-12 pl-3 pr-1.5 border-b border-line">
                  <h2 class="text-[15px] font-semibold">Ordenar ejercicios</h2>
                  <button fg-button variant="secondary" size="sm" (click)="reordering.set(false)">Listo</button>
                </div>
                <div cdkDropList cdkDropListLockAxis="y" (cdkDropListDropped)="onReorderDrop($event)">
                  @for (item of exercisesWithData(); track item.exercise.id; let i = $index) {
                    <div cdkDrag class="flex items-center gap-3 min-h-[52px] pl-3 pr-1.5 border-b border-line-soft last:border-b-0">
                      <span class="w-6 font-mono text-[13px] text-ink-2 tabular-nums">{{ rowNumber(i) }}</span>
                      <span class="flex-1 min-w-0 flex flex-col">
                        <span class="text-[15px] font-medium truncate">{{ item.exercise.name }}</span>
                        <span class="font-mono text-[12px] leading-4 text-ink-2 tabular-nums">
                          {{ loggedCountFor(item) }}/{{ item.exerciseInDay.targetSets.length }} series
                        </span>
                      </span>
                      <button type="button" cdkDragHandle
                              class="w-11 h-11 flex items-center justify-center text-ink-2 touch-none cursor-grab"
                              [attr.aria-label]="'Mover ' + item.exercise.name">
                        <fg-icon name="grip" [size]="18"></fg-icon>
                      </button>
                      <div *cdkDragPlaceholder class="min-h-[52px] bg-accent-soft border-y border-dashed border-accent"></div>
                      <ng-template cdkDragPreview [matchSize]="true">
                        <div class="flex items-center gap-3 min-h-[52px] pl-3 pr-1.5 rounded-xl bg-surface border border-accent shadow-lg text-ink">
                          <span class="w-6 font-mono text-[13px] text-ink-2 tabular-nums">{{ rowNumber(i) }}</span>
                          <span class="flex-1 min-w-0 text-[15px] font-medium truncate">{{ item.exercise.name }}</span>
                          <span class="w-11 h-11 flex items-center justify-center text-ink-2">
                            <fg-icon name="grip" [size]="18"></fg-icon>
                          </span>
                        </div>
                      </ng-template>
                    </div>
                  }
                </div>
              </fg-card>
            } @else {
            <!-- Exercise list: tap a row to expand its sets (one open at a time) -->
            <section class="flex flex-col gap-2" aria-labelledby="session-exercises-title">
              <div class="flex items-center justify-between min-h-[36px]">
                <h2 id="session-exercises-title" class="t-micro text-ink-2">Ejercicios</h2>
                @if (exercisesWithData().length > 1) {
                  <button type="button" aria-label="Ordenar ejercicios" (click)="reordering.set(true)"
                          class="touch-target flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-line bg-surface text-ink-2 cursor-pointer">
                    <fg-icon name="grip" [size]="14"></fg-icon>
                    <span class="text-[12px] leading-4 font-medium">Ordenar</span>
                  </button>
                }
              </div>
              <ul class="flex flex-col gap-2" aria-label="Ejercicios">
                @for (item of exercisesWithData(); track item.exercise.id) {
                  @let open = item.exercise.id === openId();
                  <li data-exercise-item
                      class="flex flex-col rounded-xl border bg-surface overflow-hidden transition-colors"
                      [ngClass]="open ? 'border-accent' : 'border-line'">
                    <button
                      type="button"
                      data-exercise-row
                      [attr.aria-expanded]="open"
                      (click)="toggle(item.exercise.id)"
                      class="w-full flex items-center gap-2.5 min-h-[52px] pl-3 pr-2 text-left transition-colors cursor-pointer"
                      [class.bg-accent-soft]="open"
                    >
                      @if (isComplete(item)) {
                        <fg-icon name="check-circle" [size]="14" class="text-accent-ink flex-shrink-0"></fg-icon>
                      } @else {
                        <span class="w-1.5 h-1.5 mx-1 rounded-full flex-shrink-0"
                              [class.bg-accent]="open"
                              [class.bg-dash]="!open"></span>
                      }
                      <span class="flex-1 min-w-0 text-[15px] font-medium truncate"
                            [class.text-ink]="open || !isComplete(item)"
                            [class.text-ink-2]="!open && isComplete(item)">
                        {{ item.exercise.name }}
                      </span>
                      <span class="font-mono text-[12px] leading-4 text-ink-2 tabular-nums">
                        {{ loggedCountFor(item) }}/{{ item.exerciseInDay.targetSets.length }}
                      </span>
                      <fg-icon name="chevron-down" [size]="18"
                               class="text-ink-2 flex-shrink-0 transition-transform"
                               [class.rotate-180]="open"></fg-icon>
                    </button>

                    @if (open) {
                      <fg-exercise-session-card
                        [exercise]="item.exercise"
                        [targetSets]="item.exerciseInDay.targetSets"
                        [loggedSets]="store.setsByExercise().get(item.exercise.id) ?? []"
                        [sessionId]="store.activeSession()?.id ?? ''"
                        [unit]="unit()"
                        [expanded]="true"
                        [embedded]="true"
                        [restSeconds]="item.exerciseInDay.restSeconds ?? defaultRestSeconds()"
                        [note]="item.exerciseInDay.note"
                        [progressionTargetData]="progressionTargetData()"
                        [previousSessionSets]="previousSessionSets()"
                        (setLogged)="onSetLogged($event)"
                        (setEdited)="onWorkedSetEdited($event)"
                        (setRemoved)="onWorkedSetRemoved($event)">
                      </fg-exercise-session-card>
                    }
                  </li>
                }
              </ul>
            </section>
            }
          } @else {
            <p class="t-body text-ink-2 text-center py-12">
              No hay ejercicios en este día de entrenamiento.
            </p>
          }
        }

        <!-- Cancelar (terminar vive en el encabezado) -->
        <div class="mt-4 flex flex-col gap-2">
          <div class="pt-3 border-t border-line">
            @if (!confirmingCancel()) {
              <button fg-button variant="destructive" size="md" [full]="true" leadingIcon="x"
                      (click)="confirmingCancel.set(true); confirmingComplete.set(false)"
                      [disabled]="completing() || cancelling()">
                Cancelar entrenamiento
              </button>
            } @else {
              <div class="flex flex-col gap-2">
                <span class="t-body-sm text-ink-2">¿Seguro? No se guarda nada y se borran los PRs de esta sesión.</span>
                <div class="flex gap-2">
                  <button fg-button variant="secondary" size="sm" class="flex-1"
                          (click)="confirmingCancel.set(false)">
                    Seguir entrenando
                  </button>
                  <button fg-button variant="destructive" size="sm" class="flex-1"
                          (click)="cancelSession()" [disabled]="cancelling()">
                    {{ cancelling() ? 'Cancelando...' : 'Sí, cancelar' }}
                  </button>
                </div>
              </div>
            }
          </div>
        </div>
      </main>

      <!-- Rest timer — pinned at the bottom, where the nav would be: it overlays instead of
           pushing the sets down, and +15s / Saltar stay under the thumb. -->
      <div class="sticky bottom-0 z-10" data-testid="session-bottom">
        <fg-rest-timer></fg-rest-timer>
      </div>
    </div>
  `,
})
export class TrainingSessionPage implements OnInit, OnDestroy {
  readonly store = inject(TrainingSessionStore);
  private readonly wakeLock = inject(ScreenWakeLockService);
  private readonly trainingDayRepo = inject(TrainingDayRepository);
  private readonly exerciseRepo = inject(ExerciseRepository);
  private readonly logSetUseCase = inject(LogSetUseCase);
  private readonly completeSessionUseCase = inject(CompleteSessionUseCase);
  private readonly cancelSessionUseCase = inject(CancelSessionUseCase);
  private readonly editWorkedSetUseCase = inject(EditWorkedSetUseCase);
  private readonly removeWorkedSetUseCase = inject(RemoveWorkedSetUseCase);
  private readonly getProgressionTargetUseCase = inject(GetProgressionTargetUseCase);
  private readonly getPreviousSessionSetsUseCase = inject(GetPreviousSessionSetsUseCase);
  private readonly router = inject(Router);
  private readonly navigation = inject(UpNavigationService);
  private readonly userPrefs = inject(UserPreferencesService);
  private readonly prRepo = inject(PersonalRecordRepository);
  private readonly toast = inject(ToastService);
  private readonly restTimer = inject(RestTimerService);
  private readonly reorderExercises = inject(ReorderExercisesInDayUseCase);

  /** Preferred weight unit — propagated to ExerciseSessionCard and PrCelebration (D-5, ADR-22). */
  readonly unit = this.userPrefs.unit;

  /** Rest shown for exercises without their own override — the same default the timer uses. */
  readonly defaultRestSeconds = inject(RestPreferencesService).defaultSeconds;

  private readonly weightPipe = new DisplayWeightPipe();

  readonly exercisesWithData = signal<ExerciseWithData[]>([]);
  readonly initLoading = signal(true);
  readonly completing = signal(false);
  readonly cancelling = signal(false);
  readonly confirmingCancel = signal(false);
  readonly confirmingComplete = signal(false);
  /** True while the "Ordenar" list replaces the exercise list. */
  readonly reordering = signal(false);
  /** Day exercises whose library entry was deleted: not shown, but kept in the day when reordering. */
  private hiddenExerciseIds: string[] = [];
  readonly prVisible = signal(false);
  readonly latestPrSet = signal<WorkedSet | null>(null);
  readonly latestPrExerciseName = signal('');
  readonly latestPrDelta = signal<string | null>(null);
  /** Unit of the exercise behind the banner: a plates PR is never shown in kg or lb (D4). */
  readonly latestPrWeightUnit = signal<WeightUnit>('kg');
  readonly dayLabel = signal('Sesión');

  /** Exercise the user is currently focused on (step-by-step). Null → falls back to first incomplete. */
  readonly focusedExerciseId = signal<string | null>(null);

  /** The single exercise shown in the focused view. Defaults to the first item when nothing is focused. */
  readonly focusedItem = computed<ExerciseWithData | null>(() => {
    const items = this.exercisesWithData();
    if (items.length === 0) return null;
    const id = this.focusedExerciseId();
    return items.find((i) => i.exercise.id === id) ?? items[0] ?? null;
  });

  /** Id of the focused exercise (or null). */
  readonly focusedId = computed<string | null>(() => this.focusedItem()?.exercise.id ?? null);

  /** True after tapping the open row: the list shows every exercise closed. */
  private readonly collapsed = signal(false);

  /** Exercise whose sets are expanded in the list, or null when all rows are closed. */
  readonly openId = computed<string | null>(() => (this.collapsed() ? null : this.focusedId()));

  /**
   * Progression target OBJECT for the focused exercise (slice 1 + 2).
   * Null when no previous history or the tracking type has no target (time/distance).
   * The card formats it into a string for the logger AND uses it to evaluate
   * meetsTarget() per logged set ("¡Objetivo cumplido!" badge).
   */
  readonly progressionTargetData = signal<ProgressionTarget | null>(null);

  /**
   * Sets logged for the focused exercise in its previous session, ordered by slot.
   * The card uses them to prefill each set input with what was done last time.
   */
  readonly previousSessionSets = signal<readonly WorkedSet[]>([]);

  /** Total logged sets across all exercises in this session. */
  readonly totalLoggedCount = computed(() => this.store.workedSets().length);

  /** Total target sets across all exercises in the routine day. */
  readonly totalTargetCount = computed(() =>
    this.exercisesWithData().reduce((sum, item) => sum + item.exerciseInDay.targetSets.length, 0)
  );

  /** Planned sets not logged yet; extra sets never make it negative. */
  readonly missingSetsCount = computed(() =>
    Math.max(0, this.totalTargetCount() - this.totalLoggedCount())
  );

  /** Progress as percentage 0–100. */
  readonly progressPct = computed(() => {
    const total = this.totalTargetCount();
    if (total === 0) return 0;
    return Math.min(100, (this.totalLoggedCount() / total) * 100);
  });

  /** Elapsed time formatted as M:SS or H:MM:SS. */
  readonly formattedElapsed = computed(() => formatHMS(this.store.elapsedSeconds()));

  constructor() {
    // Recompute the progression target whenever the focused exercise changes.
    // Using effect() because getAllWorkedSetsForExercise is async — cannot use computed().
    // We store the raw ProgressionTarget OBJECT; the card formats the string AND
    // evaluates meetsTarget() per logged set from it.
    effect(() => {
      const item = this.focusedItem();
      const session = this.store.activeSession();
      if (!item || !session) {
        this.progressionTargetData.set(null);
        this.previousSessionSets.set([]);
        return;
      }

      // Last time's sets for this exercise — prefill source for the logger inputs.
      void this.getPreviousSessionSetsUseCase
        .execute(item.exercise.id, session.id)
        .then((sets) => {
          this.previousSessionSets.set(sets);
        });

      const trackingType = item.exercise.trackingType;
      const firstTarget = item.exerciseInDay.targetSets[0];
      const targetReps =
        firstTarget && 'reps' in firstTarget ? (firstTarget as { reps: number }).reps : 0;

      // Slice B: pass weightUnit so the use case computes a plates-based target
      // (+1 plate increment) for plates exercises, or the kg target otherwise.
      void this.getProgressionTargetUseCase
        .execute(item.exercise.id, session.id, targetReps, trackingType, item.exercise.weightUnit)
        .then((target) => {
          this.progressionTargetData.set(target);
        });
    });
  }

  ngOnInit(): void {
    void this.userPrefs.loadOnce();
    void this.init();
  }

  /** Set once the page is left, so a late init() never takes the wake lock back. */
  private destroyed = false;

  /** Finish, cancel and minimize all leave this page, which ends the hold. */
  ngOnDestroy(): void {
    this.destroyed = true;
    this.wakeLock.release();
  }

  private async init(): Promise<void> {
    try {
      if (!this.store.activeSession()) {
        await this.store.loadActive();
      }

      const session = this.store.activeSession();
      if (!session) {
        void this.router.navigate(['/training']);
        return;
      }

      // "Pantalla siempre encendida": only while this page shows an open session.
      if (this.destroyed) return;
      this.wakeLock.hold();

      await this.store.refreshSets();

      const day = await this.trainingDayRepo.getById(session.dayId);
      if (!day) return;

      if (day.name) {
        this.dayLabel.set(day.name);
      }

      const allExercises = await this.exerciseRepo.getAll();
      const exerciseById = new Map(allExercises.map(e => [e.id, e]));

      const exercisesWithData: ExerciseWithData[] = [];
      const hidden: string[] = [];
      for (const exInDay of day.exercises) {
        const exercise = exerciseById.get(exInDay.exerciseId);
        if (exercise) {
          exercisesWithData.push({ exercise, exerciseInDay: exInDay });
        } else {
          hidden.push(exInDay.exerciseId);
        }
      }
      this.hiddenExerciseIds = hidden;
      this.exercisesWithData.set(exercisesWithData);

      // Step-by-step: start focused on the first exercise that still has sets pending.
      this.focusedExerciseId.set(this.firstIncompleteId(exercisesWithData));

      // Build rest plan from exercises that have a per-exercise override.
      const restPlan = new Map<string, number>();
      for (const exInDay of day.exercises) {
        if (exInDay.restSeconds !== undefined) {
          restPlan.set(exInDay.exerciseId, exInDay.restSeconds);
        }
      }
      this.restTimer.setRestPlan(restPlan);
    } finally {
      this.initLoading.set(false);
    }
  }

  async onSetLogged(input: LogSetInput): Promise<void> {
    try {
      // D-5: capture previous PR BEFORE executing (ADR-38)
      const previousPR = await this.prRepo.getCurrentForExercise(
        input.exerciseId,
        input.type,
      );

      const set = await this.logSetUseCase.execute(input);

      this.focusNextIncompleteAfterLogging(input.exerciseId);

      if (set.isPR) {
        this.latestPrSet.set(set);

        const prExercise = this.exercisesWithData()
          .find(e => e.exercise.id === input.exerciseId)?.exercise;
        const weightUnit = prExercise?.weightUnit ?? 'kg';
        this.latestPrExerciseName.set(prExercise?.name ?? '');
        this.latestPrWeightUnit.set(weightUnit);
        this.latestPrDelta.set(this.formatDelta(set, previousPR, weightUnit));
        this.prVisible.set(true);
      }
    } catch (err) {
      // Defensive — should not happen if form validator min(0.1) is in place (carry-over E1)
      if (typeof ngDevMode !== 'undefined' && ngDevMode) {
        console.error('[TrainingSessionPage] onSetLogged error (should be unreachable):', err);
      }
      this.toast.error('No se pudo guardar la serie', 'Intentá de nuevo');
    }
  }

  /** Edits a past set. The store refreshes via the WorkedSetEdited event. */
  async onWorkedSetEdited(updatedSet: WorkedSet): Promise<void> {
    const session = this.store.activeSession();
    if (!session) return;
    try {
      await this.editWorkedSetUseCase.execute({ sessionId: session.id, updatedSet });
    } catch {
      this.toast.error('No se pudo editar la serie', 'Intentá de nuevo');
    }
  }

  /** Removes a past set. The store refreshes via the WorkedSetRemoved event. */
  async onWorkedSetRemoved(setId: string): Promise<void> {
    const session = this.store.activeSession();
    if (!session) return;
    try {
      await this.removeWorkedSetUseCase.execute({ sessionId: session.id, setId });
    } catch {
      this.toast.error('No se pudo borrar la serie', 'Intentá de nuevo');
    }
  }

  /** "Terminar" is one tap from the logging flow, so it asks before finishing (like "Cancelar"). */
  askToComplete(): void {
    this.confirmingCancel.set(false);
    this.confirmingComplete.set(true);
  }

  async completeSession(): Promise<void> {
    const session = this.store.activeSession();
    if (!session) return;

    this.completing.set(true);
    try {
      await this.completeSessionUseCase.execute({ sessionId: session.id });
      void this.router.navigate(['/training/session/summary'], { replaceUrl: true });
    } catch {
      this.completing.set(false);
      this.toast.error('No se pudo completar la sesión', 'Intentá de nuevo');
    }
  }

  async cancelSession(): Promise<void> {
    const session = this.store.activeSession();
    if (!session) return;

    this.cancelling.set(true);
    try {
      await this.cancelSessionUseCase.execute({ sessionId: session.id });
      this.restTimer.cancel();
      this.store.clear();
      void this.navigation.up();
    } catch {
      this.cancelling.set(false);
      this.confirmingCancel.set(false);
      this.toast.error('No se pudo cancelar el entrenamiento', 'Intentá de nuevo');
    }
  }

  dismissPr(): void {
    this.prVisible.set(false);
    this.latestPrSet.set(null);
    this.latestPrExerciseName.set('');
    this.latestPrDelta.set(null);
    this.latestPrWeightUnit.set('kg');
  }

  goBack(): void {
    // Minimizing keeps the live session reachable via browser Back.
    void this.router.navigate(['/training']);
  }

  /** Focuses an exercise and expands its row — the single open card. */
  focus(exerciseId: string): void {
    this.focusedExerciseId.set(exerciseId);
    this.collapsed.set(false);
  }

  /** Row tap: opens that exercise, or closes it when it is already open. */
  toggle(exerciseId: string): void {
    if (this.openId() === exerciseId) {
      this.collapsed.set(true);
      return;
    }
    this.focus(exerciseId);
  }

  /** Two-digit position shown in the "Ordenar" list (01, 02…), like the day editor. */
  rowNumber(index: number): string {
    return String(index + 1).padStart(2, '0');
  }

  /**
   * Moves an exercise in the "Ordenar" list and saves the new order in the routine day (S2),
   * so the next sessions of this day follow it too. Focus and logged sets are untouched.
   * On failure the previous order comes back.
   */
  async onReorderDrop(event: CdkDragDrop<unknown>): Promise<void> {
    const session = this.store.activeSession();
    const before = this.exercisesWithData();
    if (!session || event.previousIndex === event.currentIndex) return;

    const items = [...before];
    moveItemInArray(items, event.previousIndex, event.currentIndex);
    this.focusedExerciseId.set(this.focusedId());
    this.exercisesWithData.set(items);

    try {
      await this.reorderExercises.execute({
        dayId: session.dayId,
        exerciseIds: [...items.map((i) => i.exercise.id), ...this.hiddenExerciseIds],
      });
    } catch {
      this.exercisesWithData.set(before);
      this.toast.error('No se pudo cambiar el orden', 'Intentá de nuevo');
    }
  }

  /** Logged sets count for an exercise in the current session. */
  loggedCountFor(item: ExerciseWithData): number {
    return this.store.setsByExercise().get(item.exercise.id)?.length ?? 0;
  }

  /** True when the exercise has logged all its target sets. */
  isComplete(item: ExerciseWithData): boolean {
    const target = item.exerciseInDay.targetSets.length;
    return target > 0 && this.loggedCountFor(item) >= target;
  }

  /** Id of the first exercise with sets still pending, or the first exercise as fallback. */
  private firstIncompleteId(items: ExerciseWithData[]): string | null {
    const incomplete = items.find((i) => !this.isComplete(i));
    return (incomplete ?? items[0])?.exercise.id ?? null;
  }

  /** Advances only after focused exercise reaches its planned set count. */
  private focusNextIncompleteAfterLogging(exerciseId: string): void {
    if (this.focusedId() !== exerciseId) return;

    const items = this.exercisesWithData();
    const currentIndex = items.findIndex((item) => item.exercise.id === exerciseId);
    const current = items[currentIndex];
    if (!current) return;

    const targetCount = current.exerciseInDay.targetSets.length;
    const completedWithNewSet =
      targetCount > 0 && this.loggedCountFor(current) + 1 >= targetCount;
    if (!completedWithNewSet) return;

    const next = items.slice(currentIndex + 1).find((item) => !this.isComplete(item));
    if (next) this.focus(next.exercise.id);
  }

  /** Format the PR delta as a human-readable string. Returns null for first-ever PR. */
  private formatDelta(newSet: WorkedSet, prev: PersonalRecord | null, weightUnit: WeightUnit): string | null {
    if (!prev) return null;
    switch (newSet.type) {
      case 'weight-reps': {
        const prevW = prev.set.type === 'weight-reps' ? prev.set.weight.value : 0;
        const diff = newSet.weight.value - prevW;
        if (diff <= 0) return null;
        // Plates stay plates (D4). Otherwise, same shape as the summary page: the preferred
        // unit, rounded to kill float noise.
        return weightUnit === 'plates'
          ? `+${formatPlates(diff)}`
          : `+${this.weightPipe.transform(Math.round(diff * 100) / 100, this.unit())}`;
      }
      case 'bodyweight-reps': {
        const prevReps = prev.set.type === 'bodyweight-reps' ? prev.set.reps.value : 0;
        const diff = newSet.reps.value - prevReps;
        return diff > 0 ? `+${diff} reps` : null;
      }
      default:
        return null;
    }
  }
}
