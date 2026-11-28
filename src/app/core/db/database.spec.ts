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

  it('opens at version 7 with the activity, health, body and nutrition indexes', () => {
    expect(db.verno).toBe(7);
    expect(db.table('foods').schema.primKey.keyPath).toBe('id');
    expect(db.table('foods').schema.indexes.map(({ name, unique }) => [name, unique])).toEqual([['nameKey', true]]);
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
    expect(db.verno).toBe(7);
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
    expect(db.verno).toBe(7);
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
    expect(db.verno).toBe(7);
    expect(await db.table('healthDaily').toArray()).toEqual([health]);
    expect(await db.table('healthDaily').where('syncedAt').equals(7).primaryKeys()).toEqual(['2026-11-27']);
    expect(await db.table('activities').toArray()).toEqual([activity]);
    expect(await db.table('bodyEntries').count()).toBe(0);
  });

  it('preserves v6 body data on upgrade to v7', async () => {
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
    expect(db.verno).toBe(7);
    expect(await db.table('bodyEntries').toArray()).toEqual([body]);
    expect(await db.table('foods').count()).toBe(0);
    expect(await db.table('mealEntries').count()).toBe(0);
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
