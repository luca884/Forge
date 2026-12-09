import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { ForgeDatabase, AuditEventRow } from './database';

describe('ForgeDatabase — version chain', () => {
  let db: ForgeDatabase;

  beforeEach(async () => {
    db = new ForgeDatabase();
    await db.open();
  });

  afterEach(async () => {
    db.close();
    await db.delete();
  });

  it('opens at version 12 with the activity, health, body, nutrition, composition, saved plate and water indexes', () => {
    expect(db.verno).toBe(12);
    expect(db.table('waterEntries').schema.primKey.keyPath).toBe('id');
    expect(db.table('waterEntries').schema.indexes.map(({ name }) => name)).toEqual(['day']);
    expect(db.table('savedPlates').schema.primKey.keyPath).toBe('id');
    expect(db.table('savedPlates').schema.indexes.map(({ name, unique }) => [name, unique])).toEqual([['nameKey', true]]);
    expect(db.table('compositionReports').schema.primKey.keyPath).toBe('id');
    expect(db.table('compositionReports').schema.indexes).toEqual([]);
    expect(db.table('nutritionSettings').schema.primKey.keyPath).toBe('id');
    expect(db.table('nutritionSettings').schema.indexes).toEqual([]);
    expect(db.table('foods').schema.primKey.keyPath).toBe('id');
    expect(db.table('foods').schema.indexes.map(({ name, unique }) => [name, unique])).toEqual([['nameKey', true], ['gtin', true]]);
    expect(db.table('mealEntries').schema.primKey.keyPath).toBe('id');
    expect(db.table('mealEntries').schema.indexes.map(({ name }) => name)).toEqual(['day']);
    expect(db.table('bodyEntries').schema.primKey.keyPath).toBe('id');
    expect(db.table('bodyEntries').schema.indexes).toEqual([]);
    expect(db.table('healthDaily').schema.primKey.keyPath).toBe('id');
    expect(db.table('healthDaily').schema.indexes.map(({ name }) => name)).toEqual(['syncedAt']);
    expect(db.table('activities').schema.primKey.keyPath).toBe('id');
    expect(db.table('activities').schema.indexes.map(({ name }) => name)).toEqual(['startedAt', 'importedAt']);
    expect(db.table('activityTracks').schema.primKey.keyPath).toBe('activityId');
  });

  it('preserves every v3 store and its data on upgrade', async () => {
    await db.delete();
    const schema = {
      profile: 'id',
      routines: 'id, isActive',
      trainingDays: 'id, routineId',
      exercises: 'id, muscleGroup, isCustom, name',
      sessions: 'id, date, routineId, dayId, status, startedAt',
      workedSets: 'id, sessionId, exerciseId, isPR',
      personalRecords: 'id, exerciseId, trackingType, achievedAt',
      auditEvents: 'id, name, occurredAt, sessionId',
    };
    const legacy = new Dexie('forge');
    legacy.version(3).stores(schema);
    const at = structuredClone(new Date('2026-05-01T00:00:00Z'));
    try {
      await legacy.open();
      for (const table of Object.keys(schema)) {
        await legacy.table(table).add({ id: table, createdAt: at, startedAt: at });
      }
    } finally {
      legacy.close();
    }

    await db.open();
    expect(db.verno).toBe(12);
    for (const [table, definition] of Object.entries(schema)) {
      const { primKey, indexes } = db.table(table).schema;
      expect([primKey.name, ...indexes.map(({ name }) => name)].join(', ')).toBe(definition);
      expect(await db.table(table).toArray()).toEqual([{ id: table, createdAt: at, startedAt: at }]);
    }
    expect(await db.table('activities').count()).toBe(0);
    expect(await db.table('activityTracks').count()).toBe(0);
    expect(await db.table('healthDaily').count()).toBe(0);
    expect(await db.table('bodyEntries').count()).toBe(0);
  });

  it('preserves v4 activity data on upgrade to v5', async () => {
    await db.delete();
    const legacy = new Dexie('forge');
    legacy.version(4).stores({
      profile: 'id',
      routines: 'id, isActive',
      trainingDays: 'id, routineId',
      exercises: 'id, muscleGroup, isCustom, name',
      sessions: 'id, date, routineId, dayId, status, startedAt',
      workedSets: 'id, sessionId, exerciseId, isPR',
      personalRecords: 'id, exerciseId, trackingType, achievedAt',
      auditEvents: 'id, name, occurredAt, sessionId',
      activities: 'id, startedAt, importedAt',
      activityTracks: 'activityId',
    });
    const activity = { id: 'a1', name: 'Paseo', startedAt: 5, importedAt: 6 };
    const track = { activityId: 'a1', points: [{ lat: 1, lon: 2, ele: null, time: null }] };
    const profile = { id: 'me', name: 'L' };
    try {
      await legacy.open();
      await legacy.table('activities').add(activity);
      await legacy.table('activityTracks').add(track);
      await legacy.table('profile').add(profile);
    } finally {
      legacy.close();
    }

    await db.open();
    expect(db.verno).toBe(12);
    expect(await db.table('activities').toArray()).toEqual([activity]);
    expect(await db.table('activityTracks').toArray()).toEqual([track]);
    expect(await db.table('profile').toArray()).toEqual([profile]);
    expect(await db.table('activities').where('startedAt').equals(5).primaryKeys()).toEqual(['a1']);
    expect(await db.table('healthDaily').count()).toBe(0);
  });

  it('preserves v5 health data on upgrade to v6', async () => {
    await db.delete();
    const legacy = new Dexie('forge');
    legacy.version(5).stores({
      profile: 'id',
      routines: 'id, isActive',
      trainingDays: 'id, routineId',
      exercises: 'id, muscleGroup, isCustom, name',
      sessions: 'id, date, routineId, dayId, status, startedAt',
      workedSets: 'id, sessionId, exerciseId, isPR',
      personalRecords: 'id, exerciseId, trackingType, achievedAt',
      auditEvents: 'id, name, occurredAt, sessionId',
      activities: 'id, startedAt, importedAt',
      activityTracks: 'activityId',
      healthDaily: 'id, syncedAt',
    });
    const health = { id: '2026-11-27', steps: 8123, distanceMeters: null, caloriesKcal: null, heartRate: null, oxygenSaturation: null, syncedAt: 7 };
    const activity = { id: 'a1', name: 'Paseo', startedAt: 5, importedAt: 6 };
    try {
      await legacy.open();
      await legacy.table('healthDaily').add(health);
      await legacy.table('activities').add(activity);
    } finally {
      legacy.close();
    }

    await db.open();
    expect(db.verno).toBe(12);
    expect(await db.table('healthDaily').toArray()).toEqual([health]);
    expect(await db.table('healthDaily').where('syncedAt').equals(7).primaryKeys()).toEqual(['2026-11-27']);
    expect(await db.table('activities').toArray()).toEqual([activity]);
    expect(await db.table('bodyEntries').count()).toBe(0);
  });

  it('preserves v6 body data on upgrade to v8', async () => {
    await db.delete();
    const legacy = new Dexie('forge');
    legacy.version(6).stores({
      profile: 'id',
      routines: 'id, isActive',
      trainingDays: 'id, routineId',
      exercises: 'id, muscleGroup, isCustom, name',
      sessions: 'id, date, routineId, dayId, status, startedAt',
      workedSets: 'id, sessionId, exerciseId, isPR',
      personalRecords: 'id, exerciseId, trackingType, achievedAt',
      auditEvents: 'id, name, occurredAt, sessionId',
      activities: 'id, startedAt, importedAt',
      activityTracks: 'activityId',
      healthDaily: 'id, syncedAt',
      bodyEntries: 'id',
    });
    const body = { id: '2026-11-28', weightKg: 82.4, waistCm: null, hipCm: null, chestCm: null, armCm: null, thighCm: null, calfCm: null, updatedAt: 9 };
    try {
      await legacy.open();
      await legacy.table('bodyEntries').add(body);
    } finally {
      legacy.close();
    }

    await db.open();
    expect(db.verno).toBe(12);
    expect(await db.table('bodyEntries').toArray()).toEqual([body]);
    expect(await db.table('foods').count()).toBe(0);
    expect(await db.table('mealEntries').count()).toBe(0);
  });

  it('preserves v7 foods without a barcode or serving on upgrade to v8', async () => {
    await db.delete();
    const legacy = new Dexie('forge');
    legacy.version(7).stores({
      profile: 'id',
      routines: 'id, isActive',
      trainingDays: 'id, routineId',
      exercises: 'id, muscleGroup, isCustom, name',
      sessions: 'id, date, routineId, dayId, status, startedAt',
      workedSets: 'id, sessionId, exerciseId, isPR',
      personalRecords: 'id, exerciseId, trackingType, achievedAt',
      auditEvents: 'id, name, occurredAt, sessionId',
      activities: 'id, startedAt, importedAt',
      activityTracks: 'activityId',
      healthDaily: 'id, syncedAt',
      bodyEntries: 'id',
      foods: 'id, &nameKey',
      mealEntries: 'id, day',
    });
    const rice = { id: 'f1', name: 'Arroz blanco cocido', nameKey: 'arroz blanco cocido', kcalPer100g: 130, proteinPer100g: 2.7, carbsPer100g: 28, fatPer100g: 0.3, updatedAt: 9 };
    const bread = { id: 'f2', name: 'Pan francés', nameKey: 'pan frances', kcalPer100g: 270, proteinPer100g: 8, carbsPer100g: 50, fatPer100g: 1, updatedAt: 10 };
    const meal = { id: 'm1', day: '2026-11-28', meal: 'lunch', foodId: 'f1', foodName: 'Arroz blanco cocido', grams: 150, kcalPer100g: 130, proteinPer100g: 2.7, carbsPer100g: 28, fatPer100g: 0.3, updatedAt: 11 };
    try {
      await legacy.open();
      await legacy.table('foods').bulkAdd([rice, bread]);
      await legacy.table('mealEntries').add(meal);
    } finally {
      legacy.close();
    }

    await db.open();
    expect(db.verno).toBe(12);
    // Las filas viejas quedan como estaban: sin barcode, sin porción, sin centinelas nuevos.
    expect(await db.table('foods').toArray()).toEqual([rice, bread]);
    expect(await db.table('mealEntries').toArray()).toEqual([meal]);
    expect(db.table('foods').schema.indexes.map(({ name, unique }) => [name, unique])).toEqual([['nameKey', true], ['gtin', true]]);
    // Y un alimento nuevo sin código puede convivir con los viejos: la ausencia no es un duplicado.
    await db.table('foods').add({ id: 'f3', name: 'Yogur natural', nameKey: 'yogur natural', kcalPer100g: 60, proteinPer100g: 3.5, carbsPer100g: 4.7, fatPer100g: 3, updatedAt: 12 });
    expect(await db.table('foods').count()).toBe(3);
  });

  it('adds the settings table on upgrade from v8 and leaves every v8 row untouched', async () => {
    await db.delete();
    const legacy = new Dexie('forge');
    legacy.version(8).stores({
      profile: 'id',
      routines: 'id, isActive',
      trainingDays: 'id, routineId',
      exercises: 'id, muscleGroup, isCustom, name',
      sessions: 'id, date, routineId, dayId, status, startedAt',
      workedSets: 'id, sessionId, exerciseId, isPR',
      personalRecords: 'id, exerciseId, trackingType, achievedAt',
      auditEvents: 'id, name, occurredAt, sessionId',
      activities: 'id, startedAt, importedAt',
      activityTracks: 'activityId',
      healthDaily: 'id, syncedAt',
      bodyEntries: 'id',
      foods: 'id, &nameKey, &gtin',
      mealEntries: 'id, day',
    });
    const profile = { id: 'me', name: 'Luca', createdAt: structuredClone(new Date('2026-05-01T00:00:00Z')), updatedAt: structuredClone(new Date('2026-05-02T00:00:00Z')) };
    const food = { id: 'f1', name: 'Arroz', nameKey: 'arroz', kcalPer100g: 130, proteinPer100g: 2.7, carbsPer100g: 28, fatPer100g: 0.3, gtin: '7790040000001', updatedAt: 9 };
    try {
      await legacy.open();
      await legacy.table('profile').add(profile);
      await legacy.table('foods').add(food);
    } finally {
      legacy.close();
    }

    await db.open();
    expect(db.verno).toBe(12);
    expect(await db.table('profile').toArray()).toEqual([profile]);
    expect(await db.table('foods').toArray()).toEqual([food]);
    expect(await db.table('nutritionSettings').count()).toBe(0);
  });

  it('adds the composition reports table on upgrade from v9 and leaves every v9 row untouched', async () => {
    await db.delete();
    const legacy = new Dexie('forge');
    legacy.version(9).stores({
      profile: 'id',
      routines: 'id, isActive',
      trainingDays: 'id, routineId',
      exercises: 'id, muscleGroup, isCustom, name',
      sessions: 'id, date, routineId, dayId, status, startedAt',
      workedSets: 'id, sessionId, exerciseId, isPR',
      personalRecords: 'id, exerciseId, trackingType, achievedAt',
      auditEvents: 'id, name, occurredAt, sessionId',
      activities: 'id, startedAt, importedAt',
      activityTracks: 'activityId',
      healthDaily: 'id, syncedAt',
      bodyEntries: 'id',
      foods: 'id, &nameKey, &gtin',
      mealEntries: 'id, day',
      nutritionSettings: 'id',
    });
    const body = { id: '2026-11-28', weightKg: 82.4, waistCm: null, hipCm: null, chestCm: null, armCm: null, thighCm: null, calfCm: null, updatedAt: 9 };
    const settings = { id: 'me', sex: 'male', birthDate: '1990-05-17', heightCm: 178, activityLevel: 'high', goal: 'maintain', proteinPerKg: 2, updatedAt: 5 };
    try {
      await legacy.open();
      await legacy.table('bodyEntries').add(body);
      await legacy.table('nutritionSettings').add(settings);
    } finally {
      legacy.close();
    }

    await db.open();
    expect(db.verno).toBe(12);
    expect(await db.table('bodyEntries').toArray()).toEqual([body]);
    expect(await db.table('nutritionSettings').toArray()).toEqual([settings]);
    expect(await db.table('compositionReports').count()).toBe(0);
  });

  it('adds the saved plates table on upgrade from v10 and leaves every v10 row untouched', async () => {
    await db.delete();
    const legacy = new Dexie('forge');
    legacy.version(10).stores({
      profile: 'id',
      routines: 'id, isActive',
      trainingDays: 'id, routineId',
      exercises: 'id, muscleGroup, isCustom, name',
      sessions: 'id, date, routineId, dayId, status, startedAt',
      workedSets: 'id, sessionId, exerciseId, isPR',
      personalRecords: 'id, exerciseId, trackingType, achievedAt',
      auditEvents: 'id, name, occurredAt, sessionId',
      activities: 'id, startedAt, importedAt',
      activityTracks: 'activityId',
      healthDaily: 'id, syncedAt',
      bodyEntries: 'id',
      foods: 'id, &nameKey, &gtin',
      mealEntries: 'id, day',
      nutritionSettings: 'id',
      compositionReports: 'id',
    });
    const food = { id: 'f1', name: 'Arroz', nameKey: 'arroz', kcalPer100g: 130, proteinPer100g: 2.7, carbsPer100g: 28, fatPer100g: 0.3, gtin: '7790040000001', updatedAt: 9 };
    const meal = { id: 'm1', day: '2026-11-28', meal: 'lunch', foodId: 'f1', foodName: 'Arroz', grams: 150, kcalPer100g: 130, proteinPer100g: 2.7, carbsPer100g: 28, fatPer100g: 0.3, updatedAt: 11 };
    const report = { id: '2025-04-15', adiposeKg: 19, muscleKg: 40.5, boneKg: 8, residualKg: 7.9, skinKg: 3.9, sumSixSkinfoldsMm: 88, updatedAt: 5 };
    try {
      await legacy.open();
      await legacy.table('foods').add(food);
      await legacy.table('mealEntries').add(meal);
      await legacy.table('compositionReports').add(report);
    } finally {
      legacy.close();
    }

    await db.open();
    expect(db.verno).toBe(12);
    expect(await db.table('foods').toArray()).toEqual([food]);
    expect(await db.table('mealEntries').toArray()).toEqual([meal]);
    expect(await db.table('compositionReports').toArray()).toEqual([report]);
    expect(await db.table('savedPlates').count()).toBe(0);
    // La tabla nueva funciona y su nombre es único.
    const plate = { id: 'p1', name: 'Plato', nameKey: 'plato', items: [{ foodId: 'f1', grams: 100 }], updatedAt: 1 };
    await db.table('savedPlates').add(plate);
    expect(await db.table('savedPlates').toArray()).toEqual([plate]);
    await expect(db.table('savedPlates').add({ ...plate, id: 'p2' })).rejects.toBeTruthy();
  });

  it('adds the water table on upgrade from v11 and leaves every v11 row untouched', async () => {
    await db.delete();
    const legacy = new Dexie('forge');
    legacy.version(11).stores({
      profile: 'id',
      routines: 'id, isActive',
      trainingDays: 'id, routineId',
      exercises: 'id, muscleGroup, isCustom, name',
      sessions: 'id, date, routineId, dayId, status, startedAt',
      workedSets: 'id, sessionId, exerciseId, isPR',
      personalRecords: 'id, exerciseId, trackingType, achievedAt',
      auditEvents: 'id, name, occurredAt, sessionId',
      activities: 'id, startedAt, importedAt',
      activityTracks: 'activityId',
      healthDaily: 'id, syncedAt',
      bodyEntries: 'id',
      foods: 'id, &nameKey, &gtin',
      mealEntries: 'id, day',
      nutritionSettings: 'id',
      compositionReports: 'id',
      savedPlates: 'id, &nameKey',
    });
    const food = { id: 'f1', name: 'Arroz', nameKey: 'arroz', kcalPer100g: 130, proteinPer100g: 2.7, carbsPer100g: 28, fatPer100g: 0.3, gtin: '7790040000001', updatedAt: 9 };
    const meal = { id: 'm1', day: '2026-11-28', meal: 'lunch', foodId: 'f1', foodName: 'Arroz', grams: 150, kcalPer100g: 130, proteinPer100g: 2.7, carbsPer100g: 28, fatPer100g: 0.3, updatedAt: 11 };
    const plate = { id: 'p1', name: 'Plato', nameKey: 'plato', items: [{ foodId: 'f1', grams: 100 }], updatedAt: 1 };
    try {
      await legacy.open();
      await legacy.table('foods').add(food);
      await legacy.table('mealEntries').add(meal);
      await legacy.table('savedPlates').add(plate);
    } finally {
      legacy.close();
    }

    await db.open();
    expect(db.verno).toBe(12);
    expect(await db.table('foods').toArray()).toEqual([food]);
    expect(await db.table('mealEntries').toArray()).toEqual([meal]);
    expect(await db.table('savedPlates').toArray()).toEqual([plate]);
    expect(await db.table('waterEntries').count()).toBe(0);
    // La tabla nueva funciona y se consulta por día.
    const water = { id: 'w1', day: '2026-11-28', ml: 250, createdAt: 1 };
    await db.table('waterEntries').add(water);
    expect(await db.table('waterEntries').where('day').equals('2026-11-28').toArray()).toEqual([water]);
    // El favorito se agrega sin índice nuevo ni reescribir filas.
    await db.table('foods').update('f1', { favorite: true });
    expect((await db.table('foods').get('f1')).favorite).toBe(true);
  });

  it('should have auditEvents table', () => {
    expect(db.auditEvents).toBeDefined();
  });
  it('should persist and retrieve an AuditEventRow', async () => {
    const row: AuditEventRow = {
      id: 'ae-1',
      name: 'WorkedSetEdited',
      occurredAt: new Date(),
      sessionId: 'session-1',
      payload: '{"kind":"WorkedSetEdited"}',
    };
    await db.auditEvents.add(row);
    const found = await db.auditEvents.get('ae-1');
    expect(found).toBeDefined();
    expect(found?.name).toBe('WorkedSetEdited');
  });

  it('should support index on name in auditEvents', async () => {
    const row: AuditEventRow = {
      id: 'ae-2',
      name: 'WorkedSetRemoved',
      occurredAt: new Date(),
      payload: '{}',
    };
    await db.auditEvents.add(row);
    const found = await db.auditEvents.where('name').equals('WorkedSetRemoved').toArray();
    expect(found.length).toBe(1);
  });

  it('should have startedAt index on sessions', async () => {
    const now = new Date();
    await db.sessions.add({
      id: 's-1',
      routineId: 'r-1',
      dayId: 'd-1',
      date: '2026-05-01',
      startedAt: now,
      status: 'completed',
      createdAt: now,
      updatedAt: now,
    });
    const found = await db.sessions.where('startedAt').aboveOrEqual(now).toArray();
    expect(found.length).toBeGreaterThanOrEqual(1);
  });

  it('ProfileRow should accept preferredUnit field', async () => {
    const now = new Date();
    await db.profile.add({
      id: 'me',
      name: 'Luca',
      preferredUnit: 'kg',
      createdAt: now,
      updatedAt: now,
    });
    const row = await db.profile.get('me');
    expect(row?.preferredUnit).toBe('kg');
  });

  it('ProfileRow without preferredUnit should still load without error', async () => {
    const now = new Date();
    await db.profile.add({
      id: 'me',
      name: 'Luca',
      createdAt: now,
      updatedAt: now,
    });
    const row = await db.profile.get('me');
    expect(row).toBeDefined();
    expect(row?.preferredUnit).toBeUndefined();
  });
});
