import { BACKUP_TABLES, InvalidBackupError, parseBackup, serializeBackup, type Backup } from './backup';

const d = (iso: string) => new Date(iso);

/** One row per table, with every date field the codec revives. */
function sampleBackup(): Backup {
  return {
    exportedAt: d('2026-11-05T21:30:00.000Z'),
    data: {
      profile: [{ id: 'me', name: 'Luca', preferredUnit: 'kg', createdAt: d('2026-01-01T10:00:00Z'), updatedAt: d('2026-02-01T10:00:00Z') }],
      routines: [{ id: 'rt-1', name: 'Torso / Pierna', isActive: true, schedule: { monday: 'day-1' }, createdAt: d('2026-01-02T10:00:00Z'), updatedAt: d('2026-01-03T10:00:00Z') }],
      trainingDays: [
        {
          id: 'day-1',
          routineId: 'rt-1',
          name: 'Torso A',
          label: 'A',
          exercises: [{ exerciseId: 'ex-1', order: 0, targetSets: [{ type: 'weight-reps', reps: 5, weightKg: 60 }], restSeconds: 120 }],
          createdAt: d('2026-01-02T10:00:00Z'),
          updatedAt: d('2026-01-02T11:00:00Z'),
        },
      ],
      exercises: [{ id: 'ex-1', name: 'Press banca', muscleGroup: 'chest', trackingType: 'weight-reps', isCustom: false, createdAt: d('2026-01-01T00:00:00Z'), updatedAt: d('2026-01-01T00:00:00Z') }],
      sessions: [
        { id: 's-1', routineId: 'rt-1', dayId: 'day-1', date: '2026-11-03', startedAt: d('2026-11-03T18:00:00Z'), endedAt: d('2026-11-03T19:00:00Z'), status: 'completed', createdAt: d('2026-11-03T18:00:00Z'), updatedAt: d('2026-11-03T19:00:00Z') },
        // In progress: no endedAt.
        { id: 's-2', routineId: 'rt-1', dayId: 'day-1', date: '2026-11-05', startedAt: d('2026-11-05T18:00:00Z'), status: 'in-progress', createdAt: d('2026-11-05T18:00:00Z'), updatedAt: d('2026-11-05T18:00:00Z') },
      ],
      workedSets: [{ id: 'ws-1', sessionId: 's-1', exerciseId: 'ex-1', type: 'weight-reps', isPR: true, reps: 5, weightKg: 62.5, createdAt: d('2026-11-03T18:10:00Z') }],
      personalRecords: [{ id: 'pr-1', exerciseId: 'ex-1', trackingType: 'weight-reps', workedSetId: 'ws-1', achievedAt: d('2026-11-03T18:10:00Z'), reps: 5, weightKg: 62.5, createdAt: d('2026-11-03T18:10:00Z'), updatedAt: d('2026-11-03T18:10:00Z') }],
      auditEvents: [{ id: 'ae-1', name: 'WorkedSetEdited', occurredAt: d('2026-11-03T18:20:00Z'), sessionId: 's-1', payload: '{"setId":"ws-1"}' }],
      activities: [
        { id: 'a-1', name: 'Vuelta', type: 'walk', startedAt: 0, importedAt: 1793813400000, stats: { distanceMeters: 111, elapsedSeconds: null, movingSeconds: 0, avgSpeedKmh: null, elevationGainMeters: null } },
        { id: 'a-2', name: 'Paseo', type: 'bike', startedAt: null, importedAt: 1793813400001, stats: { distanceMeters: 111, elapsedSeconds: null, movingSeconds: null, avgSpeedKmh: null, elevationGainMeters: null } },
      ],
      activityTracks: [
        { activityId: 'a-1', points: [{ lat: 0, lon: 0, ele: 0, time: 0 }, { lat: 0, lon: 0.001, ele: null, time: null }] },
        { activityId: 'a-2', points: [{ lat: 0, lon: 0, ele: null, time: null }, { lat: 0, lon: 0.001, ele: null, time: null }] },
      ],
      healthDaily: [
        { id: '2026-11-27', steps: 8123, distanceMeters: 6100, caloriesKcal: 2210, heartRate: { avg: 72, min: 51, max: 130, samples: 96 }, oxygenSaturation: { avg: 97, min: 94, max: 99, samples: 12 }, syncedAt: 1793813400000 },
        { id: '2026-11-28', steps: null, distanceMeters: null, caloriesKcal: null, heartRate: null, oxygenSaturation: null, syncedAt: 1793813400001 },
      ],
      bodyEntries: [
        { id: '2026-11-27', weightKg: 82.4, waistCm: 84.5, hipCm: 98, chestCm: 104, armCm: 36.5, thighCm: 58, calfCm: 38, updatedAt: 1793813400000 },
        { id: '2026-11-28', weightKg: null, waistCm: 84, hipCm: null, chestCm: null, armCm: null, thighCm: null, calfCm: null, updatedAt: 1793813400001 },
      ],
      foods: [
        { id: 'food-1', name: 'Arroz blanco cocido', nameKey: 'arroz blanco cocido', kcalPer100g: 130, proteinPer100g: 2.7, carbsPer100g: 28, fatPer100g: 0.3, gtin: '7790040000001', servingGrams: 30, servingLabel: '2 galletitas', favorite: true, updatedAt: 1793813400000 },
      ],
      mealEntries: [
        { id: 'meal-1', day: '2026-11-27', meal: 'lunch', foodId: 'food-1', foodName: 'Arroz blanco cocido', grams: 150, kcalPer100g: 130, proteinPer100g: 2.7, carbsPer100g: 28, fatPer100g: 0.3, updatedAt: 1793813400000 },
        { id: 'meal-2', day: '2026-11-27', meal: 'dinner', foodId: 'food-1', foodName: 'Arroz blanco cocido', grams: 100, kcalPer100g: 130, proteinPer100g: 2.7, carbsPer100g: 28, fatPer100g: 0.3, plate: { groupId: 'group-1', name: 'Arroz con pollo' }, updatedAt: 1793813400001 },
      ],
      nutritionSettings: [{ id: 'me', sex: 'female', birthDate: '1992-03-09', heightCm: 165, activityLevel: 'light', goal: 'lose', losePacePct: 0.5, proteinPerKg: 1.8, kcalOverride: 1800, updatedAt: 1793813400000 }],
      compositionReports: [
        { id: '2025-04-15', adiposeKg: 19, muscleKg: 40.5, boneKg: 8, residualKg: 7.9, skinKg: 3.9, sumSixSkinfoldsMm: 88, updatedAt: 1793813400000 },
        { id: '2025-04-16', adiposeKg: 18.8, muscleKg: 40.6, boneKg: 8, residualKg: 7.9, skinKg: 3.9, sumSixSkinfoldsMm: null, updatedAt: 1793813400001 },
      ],
      savedPlates: [
        { id: 'plate-1', name: 'Arroz con pollo', nameKey: 'arroz con pollo', items: [{ foodId: 'food-1', grams: 150 }, { foodId: 'food-2', grams: 120 }], favorite: true, updatedAt: 1793813400000 },
        { id: 'plate-2', name: 'Ñoquis', nameKey: 'noquis', items: [{ foodId: 'food-1', grams: 300 }], updatedAt: 1793813400001 },
      ],
      waterEntries: [
        { id: 'water-1', day: '2026-11-27', ml: 250, createdAt: 1793813400000 },
        { id: 'water-2', day: '2026-11-27', ml: 2000, createdAt: 1793813400001 },
      ],
    },
  };
}

/** What a backup older than version 10 reads as: the favorite field did not exist, so it is dropped. */
function withoutFavorites(data: Backup['data']): Backup['data'] {
  const drop = (rows: readonly Record<string, unknown>[]) => rows.map(({ favorite: _favorite, ...rest }) => rest) as never;
  return { ...data, foods: drop(data.foods), savedPlates: drop(data.savedPlates) };
}

/** A valid serialized backup, edited by `mutate` before going back to text. */
function tampered(mutate: (raw: Record<string, any>) => void): string {
  const raw = JSON.parse(serializeBackup(sampleBackup()));
  mutate(raw);
  return JSON.stringify(raw);
}

describe('backup codec', () => {
  it('round-trips every table, dates included', () => {
    const backup = sampleBackup();
    const parsed = parseBackup(serializeBackup(backup));
    expect(parsed).toEqual(backup);
    expect(parsed.data.sessions[0]?.['startedAt']).toBeInstanceOf(Date);
    expect(Object.keys(parsed.data).sort()).toEqual([...BACKUP_TABLES].sort());
  });

  it('marks the file as a Forge backup, version 10', () => {
    const raw = JSON.parse(serializeBackup(sampleBackup()));
    expect(raw.format).toBe('forge-backup');
    expect(raw.version).toBe(10);
    expect(raw.exportedAt).toBe('2026-11-05T21:30:00.000Z');
  });

  it('reads version 1 and supplies empty activity and health tables', () => {
    const text = tampered((r) => {
      r['version'] = 1;
      delete r['data'].nutritionSettings;
      delete r['data'].activities;
      delete r['data'].activityTracks;
      delete r['data'].healthDaily;
      delete r['data'].bodyEntries;
      delete r['data'].foods;
      delete r['data'].mealEntries;
    });
    const backup = sampleBackup();
    expect(parseBackup(text)).toEqual({ ...backup, data: { ...backup.data, activities: [], activityTracks: [], healthDaily: [], bodyEntries: [], foods: [], mealEntries: [], nutritionSettings: [], compositionReports: [], savedPlates: [], waterEntries: [] } });
  });

  it('reads version 2 and supplies empty health and body tables, keeping its activities', () => {
    const text = tampered((r) => {
      r['version'] = 2;
      delete r['data'].nutritionSettings;
      delete r['data'].healthDaily;
      delete r['data'].bodyEntries;
      delete r['data'].foods;
      delete r['data'].mealEntries;
    });
    const backup = sampleBackup();
    expect(parseBackup(text)).toEqual({ ...backup, data: { ...backup.data, healthDaily: [], bodyEntries: [], foods: [], mealEntries: [], nutritionSettings: [], compositionReports: [], savedPlates: [], waterEntries: [] } });
  });

  it('reads version 3 and supplies an empty body table, keeping its health days', () => {
    const text = tampered((r) => {
      r['version'] = 3;
      delete r['data'].nutritionSettings;
      delete r['data'].bodyEntries;
      delete r['data'].foods;
      delete r['data'].mealEntries;
    });
    const backup = sampleBackup();
    expect(parseBackup(text)).toEqual({ ...backup, data: { ...backup.data, bodyEntries: [], foods: [], mealEntries: [], nutritionSettings: [], compositionReports: [], savedPlates: [], waterEntries: [] } });
  });

  it('reads version 4 and supplies empty food and meal tables, keeping its body entries', () => {
    const text = tampered((r) => {
      r['version'] = 4;
      delete r['data'].nutritionSettings;
      delete r['data'].foods;
      delete r['data'].mealEntries;
    });
    const backup = sampleBackup();
    expect(parseBackup(text)).toEqual({ ...backup, data: { ...backup.data, foods: [], mealEntries: [], nutritionSettings: [], compositionReports: [], savedPlates: [], waterEntries: [] } });
  });

  it('reads version 5 and keeps its foods without the barcode or the serving', () => {
    const legacyFood = {
      id: 'food-1',
      name: 'Arroz blanco cocido',
      nameKey: 'arroz blanco cocido',
      kcalPer100g: 130,
      proteinPer100g: 2.7,
      carbsPer100g: 28,
      fatPer100g: 0.3,
      updatedAt: 1793813400000,
    };
    const text = tampered((r) => {
      r['version'] = 5;
      delete r['data'].nutritionSettings;
      delete r['data'].foods[0].gtin;
      delete r['data'].foods[0].servingGrams;
      delete r['data'].foods[0].servingLabel;
      delete r['data'].foods[0].favorite;
    });
    const backup = sampleBackup();
    expect(parseBackup(text)).toEqual({ ...backup, data: { ...backup.data, foods: [legacyFood], nutritionSettings: [], compositionReports: [], savedPlates: [], waterEntries: [] } });
  });

  it('reads version 6 and supplies an empty settings table, keeping its foods', () => {
    const text = tampered((r) => {
      r['version'] = 6;
      delete r['data'].nutritionSettings;
    });
    const backup = sampleBackup();
    expect(parseBackup(text)).toEqual({ ...backup, data: { ...withoutFavorites(backup.data), nutritionSettings: [], compositionReports: [], savedPlates: [], waterEntries: [] } });
  });

  it('reads version 7 and supplies an empty composition table, keeping its settings', () => {
    const text = tampered((r) => {
      r['version'] = 7;
      delete r['data'].compositionReports;
    });
    const backup = sampleBackup();
    expect(parseBackup(text)).toEqual({ ...backup, data: { ...withoutFavorites(backup.data), compositionReports: [], savedPlates: [], waterEntries: [] } });
  });

  it('reads version 8 and supplies an empty saved plates table, keeping its composition reports and meals', () => {
    const text = tampered((r) => {
      r['version'] = 8;
      delete r['data'].savedPlates;
      delete r['data'].mealEntries[1].plate;
    });
    const backup = sampleBackup();
    const { plate: _plate, ...plain } = backup.data.mealEntries[1]!;
    expect(parseBackup(text)).toEqual({ ...backup, data: { ...withoutFavorites(backup.data), mealEntries: [backup.data.mealEntries[0], plain], savedPlates: [], waterEntries: [] } });
  });

  it('reads saved plates, the plate group of a meal entry, and an empty plates table', () => {
    const parsed = parseBackup(serializeBackup(sampleBackup()));
    expect(parsed.data.savedPlates).toEqual(sampleBackup().data.savedPlates);
    expect(parsed.data.mealEntries[1]?.['plate']).toEqual({ groupId: 'group-1', name: 'Arroz con pollo' });
    expect('plate' in parsed.data.mealEntries[0]!).toBe(false);
    expect(parseBackup(tampered((r) => (r['data'].savedPlates = []))).data.savedPlates).toEqual([]);
  });

  it('keeps only the known fields of each saved plate, its items and a plate group', () => {
    const parsed = parseBackup(
      tampered((r) => {
        Object.assign(r['data'].savedPlates[0], { extra: 'x', createdAt: 5 });
        Object.assign(r['data'].savedPlates[0].items[0], { note: 'y' });
        Object.assign(r['data'].mealEntries[1].plate, { extra: 'z' });
      }),
    );
    expect(parsed.data.savedPlates).toEqual(sampleBackup().data.savedPlates);
    expect(parsed.data.mealEntries[1]).toEqual(sampleBackup().data.mealEntries[1]);
  });

  it.each<[string, (row: Record<string, any>) => void]>([
    ['no id', (row) => delete row['id']],
    ['an empty id', (row) => (row['id'] = '')],
    ['an empty name', (row) => (row['name'] = '  ')],
    ['a name over 80 characters', (row) => ((row['name'] = 'a'.repeat(81)), (row['nameKey'] = 'a'.repeat(81)))],
    ['a name with extra spaces', (row) => (row['name'] = ' Arroz  con pollo')],
    ['a name key that does not match the name', (row) => (row['nameKey'] = 'otro')],
    ['a missing name key', (row) => delete row['nameKey']],
    ['no items', (row) => (row['items'] = [])],
    ['items that are not a list', (row) => (row['items'] = {})],
    ['more than 30 items', (row) => (row['items'] = Array.from({ length: 31 }, (_, i) => ({ foodId: `f${i}`, grams: 10 })))],
    ['an item that is not an object', (row) => row['items'].push('x')],
    ['an item without a food id', (row) => delete row['items'][0].foodId],
    ['an item with an empty food id', (row) => (row['items'][0].foodId = '')],
    ['the same food twice', (row) => (row['items'][1].foodId = row['items'][0].foodId)],
    ['zero grams', (row) => (row['items'][0].grams = 0)],
    ['negative grams', (row) => (row['items'][0].grams = -1)],
    ['grams over 10000', (row) => (row['items'][0].grams = 10001)],
    ['grams as text', (row) => (row['items'][0].grams = '100')],
    ['a non-numeric update time', (row) => (row['updatedAt'] = null)],
  ])('rejects a saved plate with %s', (_case, change) => {
    const text = tampered((r) => change(r['data'].savedPlates[0]));
    expect(() => parseBackup(text)).toThrow(InvalidBackupError);
    expect(() => parseBackup(text)).toThrow('El archivo no es un respaldo de Forge válido.');
  });

  it.each<[string, unknown]>([
    ['an empty group id', { groupId: '', name: 'Plato' }],
    ['a missing group id', { name: 'Plato' }],
    ['an empty plate name', { groupId: 'g', name: ' ' }],
    ['a plate name over 80 characters', { groupId: 'g', name: 'a'.repeat(81) }],
    ['a missing plate name', { groupId: 'g' }],
    ['a null group', null],
    ['a group that is not an object', 'g'],
  ])('rejects a meal entry with %s', (_case, plate) => {
    const text = tampered((r) => (r['data'].mealEntries[1].plate = plate));
    expect(() => parseBackup(text)).toThrow(InvalidBackupError);
    expect(() => parseBackup(text)).toThrow('El archivo no es un respaldo de Forge válido.');
  });

  it('rejects a version 9 file whose saved plates table is missing or not a list', () => {
    expect(() => parseBackup(tampered((r) => delete r['data'].savedPlates))).toThrow(InvalidBackupError);
    expect(() => parseBackup(tampered((r) => (r['data'].savedPlates = {})))).toThrow(InvalidBackupError);
  });

  it('reads version 9 and supplies an empty water table, keeping its foods and plates', () => {
    const text = tampered((r) => {
      r['version'] = 9;
      delete r['data'].waterEntries;
    });
    const backup = sampleBackup();
    expect(parseBackup(text)).toEqual({ ...backup, data: { ...withoutFavorites(backup.data), waterEntries: [] } });
  });

  it('reads water entries and the favorite flag of foods and plates, and an empty water table', () => {
    const parsed = parseBackup(serializeBackup(sampleBackup()));
    expect(parsed.data.waterEntries).toEqual(sampleBackup().data.waterEntries);
    expect(parsed.data.foods[0]?.['favorite']).toBe(true);
    expect(parsed.data.savedPlates[0]?.['favorite']).toBe(true);
    expect('favorite' in parsed.data.savedPlates[1]!).toBe(false);
    expect(parseBackup(tampered((r) => (r['data'].waterEntries = []))).data.waterEntries).toEqual([]);
  });

  it('keeps an explicit false favorite and a food or plate without the field as they are', () => {
    const parsed = parseBackup(tampered((r) => {
      r['data'].foods[0].favorite = false;
      r['data'].savedPlates[0].favorite = false;
      delete r['data'].savedPlates[1].favorite;
    }));
    expect(parsed.data.foods[0]?.['favorite']).toBe(false);
    expect(parsed.data.savedPlates[0]?.['favorite']).toBe(false);
    expect('favorite' in parsed.data.savedPlates[1]!).toBe(false);
  });

  it.each<[string, number, unknown]>([
    ['a valid flag in a version 9 file', 9, true],
    ['a text flag in a version 9 file', 9, 'true'],
    ['a numeric flag in a version 9 file', 9, 1],
    ['a null flag in a version 9 file', 9, null],
    ['a text flag in a version 6 file', 6, 'si'],
  ])('ignores the favorite field of foods and plates before version 10: %s', (_case, version, favorite) => {
    const parsed = parseBackup(
      tampered((r) => {
        r['version'] = version;
        r['data'].foods[0].favorite = favorite;
        if (version >= 9) r['data'].savedPlates[0].favorite = favorite;
        else r['data'].savedPlates = [];
        delete r['data'].waterEntries;
        if (version < 7) delete r['data'].compositionReports;
        if (version < 7) delete r['data'].nutritionSettings;
      }),
    );
    expect('favorite' in parsed.data.foods[0]!).toBe(false);
    expect(parsed.data.foods[0]).toEqual({ ...sampleBackup().data.foods[0], favorite: undefined });
    if (version >= 9) expect('favorite' in parsed.data.savedPlates[0]!).toBe(false);
  });

  it('keeps only the known fields of each water entry', () => {
    const parsed = parseBackup(tampered((r) => Object.assign(r['data'].waterEntries[0], { extra: 'x', updatedAt: 5 })));
    expect(parsed.data.waterEntries).toEqual(sampleBackup().data.waterEntries);
  });

  it.each<[string, (row: Record<string, any>) => void]>([
    ['no id', (row) => delete row['id']],
    ['an empty id', (row) => (row['id'] = '')],
    ['no day', (row) => delete row['day']],
    ['a day that is not a date', (row) => (row['day'] = '2026-02-30')],
    ['a day with another format', (row) => (row['day'] = '27/11/2026')],
    ['no ml', (row) => delete row['ml']],
    ['zero ml', (row) => (row['ml'] = 0)],
    ['negative ml', (row) => (row['ml'] = -250)],
    ['fractional ml', (row) => (row['ml'] = 250.5)],
    ['ml over 2000', (row) => (row['ml'] = 2001)],
    ['ml as text', (row) => (row['ml'] = '250')],
    ['a non-numeric creation time', (row) => (row['createdAt'] = null)],
  ])('rejects a water entry with %s', (_case, change) => {
    const text = tampered((r) => change(r['data'].waterEntries[0]));
    expect(() => parseBackup(text)).toThrow(InvalidBackupError);
    expect(() => parseBackup(text)).toThrow('El archivo no es un respaldo de Forge válido.');
  });

  it.each<[string, (data: Record<string, any>) => void]>([
    ['a food favorite as text', (data) => (data['foods'][0].favorite = 'true')],
    ['a food favorite as a number', (data) => (data['foods'][0].favorite = 1)],
    ['a food favorite as null', (data) => (data['foods'][0].favorite = null)],
    ['a plate favorite as text', (data) => (data['savedPlates'][0].favorite = 'true')],
    ['a plate favorite as a number', (data) => (data['savedPlates'][0].favorite = 1)],
    ['a plate favorite as null', (data) => (data['savedPlates'][0].favorite = null)],
  ])('rejects %s', (_case, change) => {
    const text = tampered((r) => change(r['data']));
    expect(() => parseBackup(text)).toThrow(InvalidBackupError);
    expect(() => parseBackup(text)).toThrow('El archivo no es un respaldo de Forge válido.');
  });

  it('rejects a version 10 file whose water table is missing or not a list', () => {
    expect(() => parseBackup(tampered((r) => delete r['data'].waterEntries))).toThrow(InvalidBackupError);
    expect(() => parseBackup(tampered((r) => (r['data'].waterEntries = {})))).toThrow(InvalidBackupError);
  });

  it('reads a version 8 composition table that is empty or has reports without the skinfolds sum', () => {
    expect(parseBackup(tampered((r) => (r['data'].compositionReports = []))).data.compositionReports).toEqual([]);
    expect(parseBackup(tampered((r) => r['data'].compositionReports.splice(0, 1))).data.compositionReports).toEqual([sampleBackup().data.compositionReports[1]]);
  });

  it('keeps only the known fields of each composition report', () => {
    const parsed = parseBackup(tampered((r) => Object.assign(r['data'].compositionReports[0], { extra: 'x', createdAt: 5 })));
    expect(parsed.data.compositionReports).toEqual(sampleBackup().data.compositionReports);
    expect(Object.keys(parsed.data.compositionReports[0]!).sort()).toEqual(Object.keys(sampleBackup().data.compositionReports[0]!).sort());
  });

  it.each<[string, (row: Record<string, any>) => void]>([
    ['an impossible calendar day', (row) => (row['id'] = '2026-02-30')],
    ['an id that is not a day', (row) => (row['id'] = 'informe')],
    ['no id', (row) => delete row['id']],
    ['zero adipose mass', (row) => (row['adiposeKg'] = 0)],
    ['a muscle mass as text', (row) => (row['muscleKg'] = '32')],
    ['a missing bone mass', (row) => delete row['boneKg']],
    ['a residual mass above 300 kg', (row) => (row['residualKg'] = 300.01)],
    ['a null skin mass', (row) => (row['skinKg'] = null)],
    ['a skinfolds sum at zero', (row) => (row['sumSixSkinfoldsMm'] = 0)],
    ['a skinfolds sum above 600 mm', (row) => (row['sumSixSkinfoldsMm'] = 600.01)],
    ['a missing skinfolds sum', (row) => delete row['sumSixSkinfoldsMm']],
    ['a non-numeric update time', (row) => (row['updatedAt'] = null)],
  ])('rejects a composition report with %s', (_case, change) => {
    const text = tampered((r) => change(r['data'].compositionReports[0]));
    expect(() => parseBackup(text)).toThrow(InvalidBackupError);
    expect(() => parseBackup(text)).toThrow('El archivo no es un respaldo de Forge válido.');
  });

  it('rejects a version 8 file whose composition table is missing or not a list', () => {
    expect(() => parseBackup(tampered((r) => delete r['data'].compositionReports))).toThrow(InvalidBackupError);
    expect(() => parseBackup(tampered((r) => (r['data'].compositionReports = {})))).toThrow(InvalidBackupError);
  });

  it('reads settings without a manual override or a pace, and an empty settings table', () => {
    const lean = { id: 'me', sex: 'male', birthDate: '1990-05-17', heightCm: 178, activityLevel: 'high', goal: 'maintain', proteinPerKg: 2, updatedAt: 5 };
    expect(parseBackup(tampered((r) => (r['data'].nutritionSettings = [lean]))).data.nutritionSettings).toEqual([lean]);
    expect(parseBackup(tampered((r) => (r['data'].nutritionSettings = []))).data.nutritionSettings).toEqual([]);
  });

  it.each<[string, (row: Record<string, any>) => void]>([
    ['an id other than me', (row) => (row['id'] = 'other')],
    ['an unknown sex', (row) => (row['sex'] = 'x')],
    ['an impossible birth date', (row) => (row['birthDate'] = '1992-02-30')],
    ['a height as text', (row) => (row['heightCm'] = '165')],
    ['an unknown activity level', (row) => (row['activityLevel'] = 'extreme')],
    ['an unknown goal', (row) => (row['goal'] = 'bulk')],
    ['losing without a pace', (row) => delete row['losePacePct']],
    ['a pace while not losing', (row) => (row['goal'] = 'gain')],
    ['protein above 2.2 g/kg', (row) => (row['proteinPerKg'] = 2.5)],
    ['a missing protein per kg', (row) => delete row['proteinPerKg']],
    ['a null override', (row) => (row['kcalOverride'] = null)],
    ['negative carbs', (row) => (row['carbsOverrideG'] = -1)],
    ['a non-numeric update time', (row) => (row['updatedAt'] = 'hoy')],
  ])('rejects settings with %s', (_case, change) => {
    const text = tampered((r) => change(r['data'].nutritionSettings[0]));
    expect(() => parseBackup(text)).toThrow(InvalidBackupError);
    expect(() => parseBackup(text)).toThrow('El archivo no es un respaldo de Forge válido.');
  });

  it('rejects more than one settings row, and a version 7 file without the settings table', () => {
    expect(() => parseBackup(tampered((r) => r['data'].nutritionSettings.push({ ...r['data'].nutritionSettings[0], id: 'me2' })))).toThrow(InvalidBackupError);
    expect(() => parseBackup(tampered((r) => delete r['data'].nutritionSettings))).toThrow(InvalidBackupError);
  });

  it.each<[string, string]>([
    ['not JSON', 'esto no es json'],
    ['not an object', '[]'],
    ['another format', tampered((r) => (r['format'] = 'otra-app'))],
    ['no version', tampered((r) => delete r['version'])],
    ['a missing table', tampered((r) => delete r['data'].sessions)],
    ['missing activities in version 2', tampered((r) => delete r['data'].activities)],
    ['missing tracks in version 2', tampered((r) => (r['version'] = 2, delete r['data'].activityTracks))],
    ['missing health days in version 3', tampered((r) => (r['version'] = 3, delete r['data'].healthDaily))],
    ['missing health days in version 4', tampered((r) => delete r['data'].healthDaily)],
    ['missing body entries in version 4', tampered((r) => (r['version'] = 4, delete r['data'].bodyEntries))],
    ['missing foods in version 5', tampered((r) => delete r['data'].foods)],
    ['missing meal entries in version 5', tampered((r) => delete r['data'].mealEntries)],
    ['missing foods in version 7', tampered((r) => delete r['data'].foods)],
    ['missing meal entries in version 7', tampered((r) => delete r['data'].mealEntries)],
    ['a food without id', tampered((r) => delete r['data'].foods[0].id)],
    ['a food with an empty id', tampered((r) => (r['data'].foods[0].id = ''))],
    ['a meal entry without id', tampered((r) => delete r['data'].mealEntries[0].id)],
    ['a food with a barcode that fails its check digit', tampered((r) => (r['data'].foods[0].gtin = '7790040000000'))],
    ['a food with a barcode written with spaces', tampered((r) => (r['data'].foods[0].gtin = '7790 0400 0000 1'))],
    ['a food with a barcode that is not text', tampered((r) => (r['data'].foods[0].gtin = 7790040000001))],
    ['a food with a null barcode', tampered((r) => (r['data'].foods[0].gtin = null))],
    ['a food with serving grams at zero', tampered((r) => (r['data'].foods[0].servingGrams = 0))],
    ['a food with serving grams over the limit', tampered((r) => (r['data'].foods[0].servingGrams = 10001))],
    ['a food with a blank household measure', tampered((r) => (r['data'].foods[0].servingLabel = '   '))],
    ['a food with a household measure over 40 characters', tampered((r) => (r['data'].foods[0].servingLabel = 'a'.repeat(41)))],
    ['a food with a household measure but no serving grams', tampered((r) => delete r['data'].foods[0].servingGrams)],
    ['a meal entry with an empty id', tampered((r) => (r['data'].mealEntries[0].id = ''))],
    ['a body entry without id', tampered((r) => delete r['data'].bodyEntries[0].id)],
    ['a body entry with an empty id', tampered((r) => (r['data'].bodyEntries[0].id = ''))],
    ['a health day without id', tampered((r) => delete r['data'].healthDaily[0].id)],
    ['a health day with an empty id', tampered((r) => (r['data'].healthDaily[0].id = ''))],
    ['missing tracks primary key', tampered((r) => delete r['data'].activityTracks[0].activityId)],
    ['empty tracks primary key', tampered((r) => (r['data'].activityTracks[0].activityId = ''))],
    ['a missing original table in version 1', tampered((r) => {
      r['version'] = 1;
      delete r['data'].sessions;
      delete r['data'].activities;
      delete r['data'].activityTracks;
      delete r['data'].healthDaily;
      delete r['data'].bodyEntries;
      delete r['data'].foods;
      delete r['data'].mealEntries;
    })],
    ['a table that is not a list', tampered((r) => (r['data'].routines = {}))],
    ['a row that is not an object', tampered((r) => r['data'].exercises.push('x'))],
    ['a row without id', tampered((r) => delete r['data'].routines[0].id)],
    ['a row with an empty id', tampered((r) => (r['data'].workedSets[0].id = ''))],
    ['a missing required date', tampered((r) => delete r['data'].sessions[0].startedAt)],
    ['an invalid date', tampered((r) => (r['data'].personalRecords[0].achievedAt = 'ayer'))],
    ['an invalid optional date', tampered((r) => (r['data'].sessions[0].endedAt = 42))],
    ['an invalid export date', tampered((r) => (r['exportedAt'] = 'nunca'))],
    ['a missing export date', tampered((r) => delete r['exportedAt'])],
    ['a null optional date', tampered((r) => (r['data'].sessions[0].endedAt = null))],
    ['version 0', tampered((r) => (r['version'] = 0))],
    ['version as text', tampered((r) => (r['version'] = '1'))],
    ['an empty file', ''],
    ['a byte order mark before the JSON', '﻿' + serializeBackup(sampleBackup())],
  ])('rejects %s', (_case, text) => {
    expect(() => parseBackup(text)).toThrow(InvalidBackupError);
    expect(() => parseBackup(text)).toThrow('El archivo no es un respaldo de Forge válido.');
  });

  it('ignores tables it does not know', () => {
    const parsed = parseBackup(tampered((r) => (r['data'].otraTabla = [{ id: 'x' }])));
    expect(Object.keys(parsed.data).sort()).toEqual([...BACKUP_TABLES].sort());
  });

  it('rejects a backup from a newer version of Forge with its own message', () => {
    const text = tampered((r) => (r['version'] = 11));
    expect(() => parseBackup(text)).toThrow(InvalidBackupError);
    expect(() => parseBackup(text)).toThrow('Este respaldo es de una versión más nueva de Forge. Actualizá la app y probá de nuevo.');
  });

  describe('version gate', () => {
    const file = (version: unknown, data: object) =>
      JSON.stringify({ format: 'forge-backup', version, exportedAt: '2026-01-01T00:00:00.000Z', data });
    const original = Object.fromEntries(
      ['profile', 'routines', 'trainingDays', 'exercises', 'sessions', 'workedSets', 'personalRecords', 'auditEvents'].map((t) => [t, []]),
    );

    it.each([0, -1, 1.5, 2.5, '2', null, true])('rejects version %p as invalid', (version) => {
      expect(() => parseBackup(file(version, original))).toThrow('El archivo no es un respaldo de Forge válido.');
    });

    it.each([11, 1e9])('rejects version %p as newer', (version) => {
      expect(() => parseBackup(file(version, original))).toThrow('versión más nueva');
    });

    it('restores version 1 with every later table empty, ignoring garbage there', () => {
      const { data } = parseBackup(file(1, { ...original, activities: 5, healthDaily: 5, bodyEntries: 5, foods: 5, mealEntries: 5, nutritionSettings: 5, compositionReports: 5, savedPlates: 5 }));
      expect([data.activities, data.activityTracks, data.healthDaily, data.bodyEntries, data.foods, data.mealEntries, data.nutritionSettings, data.compositionReports, data.savedPlates]).toEqual([[], [], [], [], [], [], [], [], []]);
    });

    it('restores version 3 with the body and nutrition tables empty, ignoring garbage there', () => {
      const { data } = parseBackup(file(3, { ...original, activities: [], activityTracks: [], healthDaily: [], bodyEntries: 5, foods: 5, mealEntries: 5 }));
      expect([data.bodyEntries, data.foods, data.mealEntries]).toEqual([[], [], []]);
    });

    it('restores version 4 with the nutrition tables empty, ignoring garbage there', () => {
      const { data } = parseBackup(file(4, { ...original, activities: [], activityTracks: [], healthDaily: [], bodyEntries: [], foods: 5, mealEntries: 5 }));
      expect([data.foods, data.mealEntries]).toEqual([[], []]);
    });

    it('restores version 7 with an empty composition table, ignoring garbage there', () => {
      const base = { ...original, activities: [], activityTracks: [], healthDaily: [], bodyEntries: [], foods: [], mealEntries: [], nutritionSettings: [] };
      expect(parseBackup(file(7, { ...base, compositionReports: 5 })).data.compositionReports).toEqual([]);
    });

    it('restores version 8 with an empty saved plates table, ignoring garbage there', () => {
      const base = { ...original, activities: [], activityTracks: [], healthDaily: [], bodyEntries: [], foods: [], mealEntries: [], nutritionSettings: [], compositionReports: [] };
      expect(parseBackup(file(8, { ...base, savedPlates: 5 })).data.savedPlates).toEqual([]);
    });

    it('rejects a version 8 file whose composition reports are not a list', () => {
      const base = { ...original, activities: [], activityTracks: [], healthDaily: [], bodyEntries: [], foods: [], mealEntries: [], nutritionSettings: [] };
      expect(() => parseBackup(file(8, { ...base, compositionReports: 5 }))).toThrow('no es un respaldo de Forge válido');
    });

    it('restores version 6 with an empty settings table, ignoring garbage there', () => {
      const base = { ...original, activities: [], activityTracks: [], healthDaily: [], bodyEntries: [], foods: [], mealEntries: [] };
      expect(parseBackup(file(6, { ...base, nutritionSettings: 5 })).data.nutritionSettings).toEqual([]);
    });

    it('rejects a version 7 file whose settings are not a list', () => {
      const base = { ...original, activities: [], activityTracks: [], healthDaily: [], bodyEntries: [], foods: [], mealEntries: [] };
      expect(() => parseBackup(file(7, { ...base, nutritionSettings: 5 }))).toThrow('no es un respaldo de Forge válido');
    });

    it('rejects a version 5 file that lacks foods or mealEntries', () => {
      const base = { ...original, activities: [], activityTracks: [], healthDaily: [], bodyEntries: [] };
      expect(() => parseBackup(file(5, { ...base, mealEntries: [] }))).toThrow('no es un respaldo de Forge válido');
      expect(() => parseBackup(file(5, { ...base, foods: [] }))).toThrow('no es un respaldo de Forge válido');
    });

    it('rejects a version 6 file that lacks foods or mealEntries', () => {
      const base = { ...original, activities: [], activityTracks: [], healthDaily: [], bodyEntries: [] };
      expect(() => parseBackup(file(6, { ...base, mealEntries: [] }))).toThrow('no es un respaldo de Forge válido');
      expect(() => parseBackup(file(6, { ...base, foods: [] }))).toThrow('no es un respaldo de Forge válido');
    });

    it('rejects a version 4 file that lacks bodyEntries', () => {
      expect(() => parseBackup(file(4, { ...original, activities: [], activityTracks: [], healthDaily: [] }))).toThrow('no es un respaldo de Forge válido');
    });

    it('rejects a version 3 file that lacks healthDaily', () => {
      expect(() => parseBackup(file(3, { ...original, activities: [], activityTracks: [] }))).toThrow('no es un respaldo de Forge válido');
    });
  });
});
