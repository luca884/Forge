import { TestBed } from '@angular/core/testing';
import type { ActivitySummary } from '@features/activities/domain/activity.repository';
import { ListActivitiesUseCase } from '@features/activities/domain/use-cases/list-activities.use-case';
import type { BodyEntry } from '@features/health/domain/body-entry.entity';
import { ListBodyEntriesUseCase } from '@features/health/domain/use-cases/list-body-entries.use-case';
import type { MealEntry } from '@features/nutrition/domain/meal-entry.entity';
import { ListMealEntriesUseCase } from '@features/nutrition/domain/use-cases/list-meal-entries.use-case';
import type { Session } from '@features/training/domain/session.entity';
import { SessionRepository } from '@features/training/domain/session.repository';
import { ListDiaryUseCase } from './list-diary.use-case';

const from = '2026-09-08';
const to = '2026-09-10';
const at = (day: number, hour: number, minute = 0) => new Date(2026, 8, day, hour, minute);

function session(id: string, startedAt: Date): Session {
  return { id, routineId: 'routine', dayId: 'routine-day', date: startedAt.toISOString().slice(0, 10),
    startedAt, createdAt: startedAt, updatedAt: startedAt, status: 'completed' };
}

function activity(id: string, startedAt: number | null, importedAt: number): ActivitySummary {
  return { id, name: id, type: 'walk', startedAt, importedAt,
    stats: { distanceMeters: 3400, elapsedSeconds: 2280, movingSeconds: null, avgSpeedKmh: null, elevationGainMeters: null } };
}

const breakfast: MealEntry = {
  id: 'breakfast', day: to, meal: 'breakfast', foodId: null, foodName: 'Tostadas', grams: 50,
  kcalPer100g: 260, proteinPer100g: 8, carbsPer100g: 48, fatPer100g: 4, updatedAt: +at(11, 20),
};
const body: BodyEntry = {
  id: to, weightKg: 72, waistCm: null, hipCm: null, chestCm: null, armCm: null,
  thighCm: null, calfCm: null, updatedAt: +at(12, 21),
};

function setup(
  sessions: readonly Session[] = [], meals: readonly MealEntry[] = [],
  bodies: readonly BodyEntry[] = [], activities: readonly ActivitySummary[] = [],
) {
  for (const source of [sessions, meals, bodies, activities]) {
    for (const record of source) Object.freeze(record);
    Object.freeze(source);
  }
  const reads = {
    sessions: jest.fn().mockResolvedValue(sessions),
    meals: jest.fn().mockResolvedValue(meals),
    bodies: jest.fn().mockResolvedValue(bodies),
    activities: jest.fn().mockResolvedValue(activities),
  };
  const saveSession = jest.fn();
  TestBed.configureTestingModule({ providers: [
    ListDiaryUseCase,
    { provide: SessionRepository, useValue: { getAllSessions: reads.sessions, save: saveSession } },
    { provide: ListMealEntriesUseCase, useValue: { execute: reads.meals } },
    { provide: ListBodyEntriesUseCase, useValue: { execute: reads.bodies } },
    { provide: ListActivitiesUseCase, useValue: { execute: reads.activities } },
  ] });
  return { diary: TestBed.inject(ListDiaryUseCase), reads, saveSession };
}

describe('ListDiaryUseCase', () => {
  it('groups across sources newest day first, keeping real start times and leaving meals and body untimed', async () => {
    const first = session('first', at(8, 0));
    const latest = session('latest', at(10, 0));
    const walk = activity('walk', +at(10, 18, 5), +at(11, 9));
    const { diary, reads, saveSession } = setup([first, latest], [breakfast], [body], [walk]);

    await expect(diary.execute(from, to)).resolves.toEqual([
      { day: to, entries: [
        { kind: 'activity', startedAt: +at(10, 18, 5), activity: walk },
        { kind: 'session', startedAt: +at(10, 0), session: latest },
        { kind: 'meal', meal: 'breakfast', entry: breakfast },
        { kind: 'body', entry: body },
      ] },
      { day: from, entries: [{ kind: 'session', startedAt: +at(8, 0), session: first }] },
    ]);
    expect(reads.sessions.mock.calls).toEqual([[at(8, 0)]]);
    expect(reads.meals.mock.calls).toEqual([[from, to]]);
    expect(reads.bodies.mock.calls).toEqual([[from, to]]);
    expect(reads.activities.mock.calls).toEqual([[]]);
    expect(saveSession).not.toHaveBeenCalled();
    expect([+first.startedAt, +latest.startedAt]).toEqual([+at(8, 0), +at(10, 0)]);
  });

  it('uses the import day for an undated activity without presenting the import time as its start, and excludes records outside the window', async () => {
    const undated = activity('undated', null, +at(10, 14));
    const before = activity('before', +at(7, 23, 59), +at(9, 12));
    const after = activity('after', +at(11, 0), +at(11, 0));
    const { diary, saveSession } = setup([session('future', at(11, 0))], [], [], [after, before, undated]);

    await expect(diary.execute(from, to)).resolves.toEqual([
      { day: to, entries: [{ kind: 'activity', startedAt: null, activity: undated }] },
    ]);
    expect(saveSession).not.toHaveBeenCalled();
  });

  it('returns no day groups for empty sources', async () => {
    const { diary, saveSession } = setup();
    await expect(diary.execute(from, to)).resolves.toEqual([]);
    expect(saveSession).not.toHaveBeenCalled();
  });
});
