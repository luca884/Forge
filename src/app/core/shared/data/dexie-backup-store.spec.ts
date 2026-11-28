/**
 * DexieBackupStore against a real database (fake-indexeddb, registered in setup-jest.ts).
 */
import { TestBed } from '@angular/core/testing';
import { ForgeDatabaseService } from '@core/db/forge-database.service';
import { BACKUP_TABLES, parseBackup, serializeBackup, type BackupData } from '../domain/backup/backup';
import { DexieBackupStore } from './dexie-backup-store';

const d = (iso: string) => new Date(iso);

/** One row per table; `tag` makes ids and names distinct between data sets. */
function dataSet(tag: string): BackupData {
  // Usar la misma representación Date que devuelve IndexedDB en Jest.
  const at = structuredClone(d('2026-11-03T18:00:00Z'));
  return {
    profile: [{ id: 'me', name: `Perfil ${tag}`, preferredUnit: 'kg', createdAt: at, updatedAt: at }],
    routines: [{ id: `rt-${tag}`, name: `Rutina ${tag}`, isActive: true, schedule: null, createdAt: at, updatedAt: at }],
    trainingDays: [{ id: `day-${tag}`, routineId: `rt-${tag}`, name: `Día ${tag}`, exercises: [], createdAt: at, updatedAt: at }],
    exercises: [{ id: `ex-${tag}`, name: `Ejercicio ${tag}`, muscleGroup: 'legs', trackingType: 'weight-reps', isCustom: true, createdAt: at, updatedAt: at }],
    sessions: [{ id: `s-${tag}`, routineId: `rt-${tag}`, dayId: `day-${tag}`, date: '2026-11-03', startedAt: at, status: 'in-progress', createdAt: at, updatedAt: at }],
    workedSets: [{ id: `ws-${tag}`, sessionId: `s-${tag}`, exerciseId: `ex-${tag}`, type: 'weight-reps', isPR: false, reps: 5, weightKg: 60, createdAt: at }],
    personalRecords: [{ id: `pr-${tag}`, exerciseId: `ex-${tag}`, trackingType: 'weight-reps', workedSetId: `ws-${tag}`, achievedAt: at, reps: 5, weightKg: 60, createdAt: at, updatedAt: at }],
    auditEvents: [{ id: `ae-${tag}`, name: 'WorkedSetEdited', occurredAt: at, payload: '{}' }],
    activities: [{ id: `a-${tag}`, name: `Paseo ${tag}`, type: 'walk', startedAt: at.getTime(), importedAt: at.getTime() + 1, stats: { distanceMeters: 111, elapsedSeconds: null, movingSeconds: 0, avgSpeedKmh: null, elevationGainMeters: null } }],
    activityTracks: [{ activityId: `a-${tag}`, points: [{ lat: 0, lon: 0, ele: 0, time: at.getTime() }, { lat: 0, lon: 0.001, ele: null, time: null }] }],
    healthDaily: [{ id: '2026-11-03', steps: 8123, distanceMeters: 6100, caloriesKcal: 2210, heartRate: { avg: 72, min: 51, max: 130, samples: 96 }, oxygenSaturation: null, syncedAt: at.getTime() }],
    bodyEntries: [{ id: '2026-11-03', weightKg: 82.4, waistCm: 84.5, hipCm: null, chestCm: null, armCm: null, thighCm: null, calfCm: 38, updatedAt: at.getTime() }],
    foods: [{ id: `food-${tag}`, name: `Arroz ${tag}`, nameKey: `arroz ${tag}`, kcalPer100g: 130, proteinPer100g: 2.7, carbsPer100g: 28, fatPer100g: 0.3, updatedAt: at.getTime() }],
    mealEntries: [{ id: `meal-${tag}`, day: '2026-11-03', meal: 'lunch', foodId: `food-${tag}`, foodName: `Arroz ${tag}`, grams: 150, kcalPer100g: 130, proteinPer100g: 2.7, carbsPer100g: 28, fatPer100g: 0.3, updatedAt: at.getTime() }],
  };
}

describe('DexieBackupStore', () => {
  let db: ForgeDatabaseService;
  let store: DexieBackupStore;

  async function seed(data: BackupData): Promise<void> {
    for (const table of BACKUP_TABLES) await db.table(table).bulkAdd([...data[table]]);
  }

  async function contents(): Promise<Record<string, unknown[]>> {
    return Object.fromEntries(await Promise.all(BACKUP_TABLES.map(async (t) => [t, await db.table(t).toArray()])));
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [ForgeDatabaseService, DexieBackupStore] });
    db = TestBed.inject(ForgeDatabaseService);
    store = TestBed.inject(DexieBackupStore);
    await db.open();
  });

  afterEach(async () => {
    db.close();
    await db.delete();
  });

  it('readAll returns every row of every table', async () => {
    await seed(dataSet('a'));
    expect(await store.readAll()).toEqual(dataSet('a'));
  });

  it('replaceAll leaves exactly the given rows: the previous ones are gone', async () => {
    await seed(dataSet('old'));
    await store.replaceAll(dataSet('new'));
    expect(await contents()).toEqual(dataSet('new'));
  });

  it('replaceAll is all or nothing: when a row cannot be written, the previous data stays', async () => {
    await seed(dataSet('old'));
    const broken = dataSet('new');
    // Two workedSets with the same id: the second insert fails after the clears already ran.
    const withDuplicate: BackupData = { ...broken, workedSets: [...broken.workedSets, ...broken.workedSets] };

    await expect(store.replaceAll(withDuplicate)).rejects.toThrow();
    expect(await contents()).toEqual(dataSet('old'));
  });

  it('a new backup restores the database including activities and their exact tracks', async () => {
    await seed(dataSet('a'));
    const file = serializeBackup({ exportedAt: new Date(), data: await store.readAll() });
    await store.replaceAll(dataSet('other'));

    await store.replaceAll(parseBackup(file).data);
    expect(await contents()).toEqual(dataSet('a'));
  });

  it('restores a version 1 backup and clears the activity and health tables', async () => {
    await seed(dataSet('current'));
    const { activities: _activities, activityTracks: _activityTracks, healthDaily: _healthDaily, bodyEntries: _bodyEntries, foods: _foods, mealEntries: _mealEntries, ...legacy } = dataSet('legacy');
    const file = JSON.stringify({ format: 'forge-backup', version: 1, exportedAt: new Date(), data: legacy });

    await store.replaceAll(parseBackup(file).data);

    expect(await contents()).toEqual({ ...legacy, activities: [], activityTracks: [], healthDaily: [], bodyEntries: [], foods: [], mealEntries: [] });
  });

  it('restores a version 2 backup, keeping its activities and clearing the health table', async () => {
    await seed(dataSet('current'));
    const { healthDaily: _healthDaily, bodyEntries: _bodyEntries, foods: _foods, mealEntries: _mealEntries, ...legacy } = dataSet('legacy');
    const file = JSON.stringify({ format: 'forge-backup', version: 2, exportedAt: new Date(), data: legacy });

    await store.replaceAll(parseBackup(file).data);

    expect(await contents()).toEqual({ ...legacy, healthDaily: [], bodyEntries: [], foods: [], mealEntries: [] });
  });

  it('restores a version 3 backup, keeping its health days and clearing the body table', async () => {
    await seed(dataSet('current'));
    const { bodyEntries: _bodyEntries, foods: _foods, mealEntries: _mealEntries, ...legacy } = dataSet('legacy');
    const file = JSON.stringify({ format: 'forge-backup', version: 3, exportedAt: new Date(), data: legacy });

    await store.replaceAll(parseBackup(file).data);

    expect(await contents()).toEqual({ ...legacy, bodyEntries: [], foods: [], mealEntries: [] });
  });

  it('restores a version 4 backup, keeping its body entries and clearing the nutrition tables', async () => {
    await seed(dataSet('current'));
    const { foods: _foods, mealEntries: _mealEntries, ...legacy } = dataSet('legacy');
    const file = JSON.stringify({ format: 'forge-backup', version: 4, exportedAt: new Date(), data: legacy });

    await store.replaceAll(parseBackup(file).data);

    expect(await contents()).toEqual({ ...legacy, foods: [], mealEntries: [] });
  });
  it('a backup with two foods sharing a name key fails to restore and keeps the previous data', async () => {
    await seed(dataSet('old'));
    const incoming = dataSet('new');
    const duplicated: BackupData = { ...incoming, foods: [incoming.foods[0]!, { ...incoming.foods[0]!, id: 'food-other', name: 'ARROZ new' }] };
    const parsed = parseBackup(serializeBackup({ exportedAt: new Date(), data: duplicated })).data;

    await expect(store.replaceAll(parsed)).rejects.toThrow();

    expect(await contents()).toEqual(dataSet('old'));
  });
});
