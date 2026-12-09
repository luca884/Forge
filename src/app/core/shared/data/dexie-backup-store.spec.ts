/**
 * DexieBackupStore against a real database (fake-indexeddb, registered in setup-jest.ts).
 */
import { TestBed } from '@angular/core/testing';
import { ForgeDatabaseService } from '@core/db/forge-database.service';
import { DexieFoodRepository } from '@features/nutrition/data/dexie-food.repository';
import { FoodRepository } from '@features/nutrition/domain/food.repository';
import { SaveFoodUseCase } from '@features/nutrition/domain/use-cases/save-food.use-case';
import { BACKUP_FORMAT, BACKUP_TABLES, InvalidBackupError, parseBackup, serializeBackup, type BackupData, type BackupRow } from '../domain/backup/backup';
import { BackupStore } from '../domain/backup/backup-store';
import { ExportBackupUseCase, RestoreBackupUseCase } from '../domain/use-cases/backup.use-cases';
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
    foods: [{ id: `food-${tag}`, name: `Arroz ${tag}`, nameKey: `arroz ${tag}`, kcalPer100g: 130, proteinPer100g: 2.7, carbsPer100g: 28, fatPer100g: 0.3, gtin: '7790040000001', servingGrams: 30, servingLabel: '2 galletitas', favorite: true, updatedAt: at.getTime() }],
    mealEntries: [
      { id: `meal-${tag}`, day: '2026-11-03', meal: 'lunch', foodId: `food-${tag}`, foodName: `Arroz ${tag}`, grams: 150, kcalPer100g: 130, proteinPer100g: 2.7, carbsPer100g: 28, fatPer100g: 0.3, updatedAt: at.getTime() },
      { id: `meal-plate-${tag}`, day: '2026-11-03', meal: 'dinner', foodId: `food-${tag}`, foodName: `Arroz ${tag}`, grams: 80, kcalPer100g: 130, proteinPer100g: 2.7, carbsPer100g: 28, fatPer100g: 0.3, plate: { groupId: `group-${tag}`, name: `Plato ${tag}` }, updatedAt: at.getTime() + 1 },
    ],
    nutritionSettings: [{ id: 'me', sex: 'male', birthDate: '1990-05-17', heightCm: 178, activityLevel: 'high', goal: 'lose', losePacePct: 1, proteinPerKg: 2, kcalOverride: 2200, updatedAt: at.getTime() }],
    savedPlates: [{ id: `plate-${tag}`, name: `Plato ${tag}`, nameKey: `plato ${tag}`, items: [{ foodId: `food-${tag}`, grams: 150 }, { foodId: 'food-second', grams: 80 }], favorite: true, updatedAt: at.getTime() }],
    waterEntries: [{ id: `water-${tag}`, day: '2026-11-03', ml: 250, createdAt: at.getTime() }],
    compositionReports: [{ id: '2025-04-15', adiposeKg: 19, muscleKg: 40.5, boneKg: 8, residualKg: 7.9, skinKg: 3.9, sumSixSkinfoldsMm: 88, updatedAt: at.getTime() }],
  };
}

/** What a backup older than version 10 restores as: it did not define `favorite`, so the field is dropped. */
function withoutFavorites<T extends { foods?: readonly object[]; savedPlates?: readonly object[] }>(data: T): T {
  const drop = (rows: readonly object[]) => rows.map(({ favorite: _favorite, ...rest }: { favorite?: unknown }) => rest);
  return {
    ...data,
    ...(data.foods === undefined ? {} : { foods: drop(data.foods) }),
    ...(data.savedPlates === undefined ? {} : { savedPlates: drop(data.savedPlates) }),
  };
}

const emptyBodyEntry = {
  id: '2024-02-29',
  weightKg: null,
  waistCm: null,
  hipCm: null,
  chestCm: null,
  armCm: null,
  thighCm: null,
  calfCm: null,
  updatedAt: 1709215200000,
};

describe('DexieBackupStore', () => {
  let db: ForgeDatabaseService;
  let store: DexieBackupStore;

  async function restoreFile(file: string): Promise<void> {
    const restore = TestBed.inject(RestoreBackupUseCase);
    await restore.execute(restore.read(file));
  }

  async function seed(data: BackupData): Promise<void> {
    for (const table of BACKUP_TABLES) await db.table(table).bulkAdd([...data[table]]);
  }

  async function contents(): Promise<Record<string, unknown[]>> {
    return Object.fromEntries(await Promise.all(BACKUP_TABLES.map(async (t) => [t, await db.table(t).toArray()])));
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        ForgeDatabaseService,
        DexieBackupStore,
        ExportBackupUseCase,
        RestoreBackupUseCase,
        { provide: BackupStore, useExisting: DexieBackupStore },
        // El catálogo real: la prueba de abajo renombra un alimento guardado en esta misma base.
        DexieFoodRepository,
        SaveFoodUseCase,
        { provide: FoodRepository, useClass: DexieFoodRepository },
      ],
    });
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

  it('round-trips a v9 backup with exact body values and every other table', async () => {
    const other = dataSet('other');
    const data: BackupData = {
      ...other,
      profile: other.profile.map((profile) => ({ ...profile, preferredUnit: 'lb' })),
      bodyEntries: [
        { ...emptyBodyEntry, weightKg: 82.4267 },
        { ...emptyBodyEntry, id: '2024-03-01', waistCm: 84.125, calfCm: 300, updatedAt: 1709301600000 },
        ...other.bodyEntries,
      ],
    };
    await seed(data);
    const exporter = TestBed.inject(ExportBackupUseCase);
    const file = await exporter.execute();
    expect(JSON.parse(file).version).toBe(10);
    await store.replaceAll(dataSet('current'));

    await restoreFile(file);

    expect(await store.readAll()).toEqual(data);
    expect(JSON.parse(await exporter.execute()).data).toEqual(JSON.parse(file).data);
  });

  describe.each([4, 5, 6, 7, 8, 9, 10])('backup v%i', (version) => {
    it.each<[string, BackupRow<'bodyEntries'>]>([
      ['no weight or measurements', emptyBodyEntry],
      ['a calf measurement above 300 cm', { ...emptyBodyEntry, calfCm: 300.01 }],
      ['an impossible calendar day', { ...emptyBodyEntry, id: '2024-02-30', weightKg: 82 }],
      ['a weight supplied as text', { ...emptyBodyEntry, weightKg: '82' }],
      ['zero weight', { ...emptyBodyEntry, weightKg: 0 }],
      ['a non-numeric update timestamp', { ...emptyBodyEntry, weightKg: 82, updatedAt: null }],
    ])('rejects a body row with %s without changing the database', async (_case, invalidRow) => {
      const original = dataSet('current');
      await seed(original);
      const exporter = TestBed.inject(ExportBackupUseCase);
      const before = JSON.parse(await exporter.execute()).data;
      const replacement = dataSet('replacement');
      const data = { ...replacement, bodyEntries: [...replacement.bodyEntries, invalidRow] };
      const exportedAt = d('2026-11-04T18:00:00Z');
      const { foods, mealEntries, nutritionSettings, compositionReports, savedPlates, waterEntries: _water, ...legacy } = data;
      const legacyFoods = foods.map(({ gtin: _gtin, servingGrams: _servingGrams, servingLabel: _servingLabel, ...food }) => food);
      const file = version === 10
        ? serializeBackup({ exportedAt, data })
        : JSON.stringify({
            format: BACKUP_FORMAT,
            version,
            exportedAt,
            data:
              version === 4 ? legacy
              : version === 5 ? { ...legacy, foods: legacyFoods, mealEntries }
              : version === 6 ? { ...legacy, foods, mealEntries }
              : version === 7 ? { ...legacy, foods, mealEntries, nutritionSettings }
              : version === 8 ? { ...legacy, foods, mealEntries, nutritionSettings, compositionReports }
              : { ...legacy, foods, mealEntries, nutritionSettings, compositionReports, savedPlates },
          });

      expect(JSON.parse(file).version).toBe(version);
      await expect(restoreFile(file)).rejects.toMatchObject({
        name: 'InvalidBackupError',
        message: 'El archivo no es un respaldo de Forge válido.',
      });
      expect(await store.readAll()).toEqual(original);
      expect(JSON.parse(await exporter.execute()).data).toEqual(before);
    });
  });

  it('restores a version 1 backup and clears the activity and health tables', async () => {
    await seed(dataSet('current'));
    const { activities: _activities, activityTracks: _activityTracks, healthDaily: _healthDaily, bodyEntries: _bodyEntries, foods: _foods, mealEntries: _mealEntries, nutritionSettings: _settings, compositionReports: _reports, savedPlates: _plates, waterEntries: _water, ...legacy } = dataSet('legacy');
    const file = JSON.stringify({ format: 'forge-backup', version: 1, exportedAt: new Date(), data: legacy });

    await restoreFile(file);

    expect(await contents()).toEqual({ ...legacy, activities: [], activityTracks: [], healthDaily: [], bodyEntries: [], foods: [], mealEntries: [], nutritionSettings: [], compositionReports: [], savedPlates: [], waterEntries: [] });
  });

  it('restores a version 2 backup, keeping its activities and clearing the health table', async () => {
    await seed(dataSet('current'));
    const { healthDaily: _healthDaily, bodyEntries: _bodyEntries, foods: _foods, mealEntries: _mealEntries, nutritionSettings: _settings, compositionReports: _reports, savedPlates: _plates, waterEntries: _water, ...legacy } = dataSet('legacy');
    const file = JSON.stringify({ format: 'forge-backup', version: 2, exportedAt: new Date(), data: legacy });

    await restoreFile(file);

    expect(await contents()).toEqual({ ...legacy, healthDaily: [], bodyEntries: [], foods: [], mealEntries: [], nutritionSettings: [], compositionReports: [], savedPlates: [], waterEntries: [] });
  });

  it('restores a version 3 backup, keeping its health days and clearing the body table', async () => {
    await seed(dataSet('current'));
    const { bodyEntries: _bodyEntries, foods: _foods, mealEntries: _mealEntries, nutritionSettings: _settings, compositionReports: _reports, savedPlates: _plates, waterEntries: _water, ...legacy } = dataSet('legacy');
    const file = JSON.stringify({ format: 'forge-backup', version: 3, exportedAt: new Date(), data: legacy });

    await restoreFile(file);

    expect(await contents()).toEqual({ ...legacy, bodyEntries: [], foods: [], mealEntries: [], nutritionSettings: [], compositionReports: [], savedPlates: [], waterEntries: [] });
  });

  it('restores a version 4 backup, keeping its body entries and clearing the nutrition tables', async () => {
    await seed(dataSet('current'));
    const { foods: _foods, mealEntries: _mealEntries, nutritionSettings: _settings, compositionReports: _reports, savedPlates: _plates, waterEntries: _water, ...legacy } = dataSet('legacy');
    const file = JSON.stringify({ format: 'forge-backup', version: 4, exportedAt: new Date(), data: legacy });

    await store.replaceAll(parseBackup(file).data);

    expect(await contents()).toEqual({ ...legacy, foods: [], mealEntries: [], nutritionSettings: [], compositionReports: [], savedPlates: [], waterEntries: [] });
  });
  it('after restoring a version 7 backup, a rename keeps the barcode and the package serving', async () => {
    await seed(dataSet('a'));
    const file = serializeBackup({ exportedAt: new Date(), data: await store.readAll() });
    await store.replaceAll(dataSet('other'));
    await store.replaceAll(parseBackup(file).data);
    const mealsBefore = await db.table('mealEntries').toArray();

    // Lo mismo que manda el formulario de edición al cambiar el nombre: no manda los campos del envase.
    const foods = TestBed.inject(FoodRepository);
    const renamed = await TestBed.inject(SaveFoodUseCase).execute({
      id: 'food-a',
      name: 'Arroz integral',
      kcalPer100g: 131,
      proteinPer100g: 2.8,
      carbsPer100g: 27,
      fatPer100g: 0.4,
    });

    // El pedido no nombra el favorito: el alimento devuelto no lo trae, pero el repositorio conserva el guardado.
    const { favorite: restoredFavorite, ...restoredFood } = dataSet('a').foods[0]!;
    expect(restoredFavorite).toBe(true);
    expect(renamed).toEqual({
      ...restoredFood,
      name: 'Arroz integral',
      nameKey: 'arroz integral',
      kcalPer100g: 131,
      proteinPer100g: 2.8,
      carbsPer100g: 27,
      fatPer100g: 0.4,
      updatedAt: expect.any(Number),
    });
    expect(await foods.get('food-a')).toEqual({ ...renamed, favorite: true });
    // El código del envase sigue encontrando el alimento con su nombre nuevo.
    expect((await foods.findByGtin('7790040000001'))?.name).toBe('Arroz integral');
    // Los días ya registrados conservan su copia: renombrar el alimento no toca las comidas.
    expect(await db.table('mealEntries').toArray()).toEqual(mealsBefore);
  });

  it('a version 7 backup keeps the barcode and the package serving of a food', async () => {
    await seed(dataSet('a'));
    const file = serializeBackup({ exportedAt: new Date(), data: await store.readAll() });
    expect(parseBackup(file).data.foods).toEqual(dataSet('a').foods);

    await store.replaceAll(dataSet('other'));
    await store.replaceAll(parseBackup(file).data);
    expect((await store.readAll()).foods).toEqual(dataSet('a').foods);
  });

  it('restores a version 6 backup, keeping its foods and clearing the settings', async () => {
    await seed(dataSet('current'));
    const { nutritionSettings: _settings, compositionReports: _reports, savedPlates: _plates, waterEntries: _water, ...legacy } = dataSet('legacy');
    const file = JSON.stringify({ format: 'forge-backup', version: 6, exportedAt: new Date(), data: legacy });

    await restoreFile(file);

    expect(await contents()).toEqual({ ...withoutFavorites(legacy), nutritionSettings: [], compositionReports: [], savedPlates: [], waterEntries: [] });
  });

  it('keeps the settings through export and restore, and a restore without them clears the stored ones', async () => {
    await seed(dataSet('a'));
    const file = await TestBed.inject(ExportBackupUseCase).execute();
    expect(JSON.parse(file).data.nutritionSettings).toEqual(dataSet('a').nutritionSettings);
    await store.replaceAll(dataSet('other'));
    await db.table('nutritionSettings').clear();

    await restoreFile(file);

    expect(await db.table('nutritionSettings').toArray()).toEqual(dataSet('a').nutritionSettings);
  });

  it('rejects an invalid settings row before any write and keeps the previous data', async () => {
    const original = dataSet('current');
    await seed(original);
    const raw = JSON.parse(serializeBackup({ exportedAt: new Date(), data: dataSet('new') }));
    raw.data.nutritionSettings[0].proteinPerKg = 5;

    await expect(restoreFile(JSON.stringify(raw))).rejects.toMatchObject({
      name: 'InvalidBackupError',
      message: 'El archivo no es un respaldo de Forge válido.',
    });
    expect(await contents()).toEqual(original);
  });

  it('restores a version 7 backup, keeping its settings and clearing the composition reports', async () => {
    await seed(dataSet('current'));
    const { compositionReports: _reports, savedPlates: _plates, waterEntries: _water, ...legacy } = dataSet('legacy');
    const file = JSON.stringify({ format: 'forge-backup', version: 7, exportedAt: new Date(), data: legacy });

    await restoreFile(file);

    expect(await contents()).toEqual({ ...withoutFavorites(legacy), compositionReports: [], savedPlates: [], waterEntries: [] });
  });

  it('keeps the composition reports through export and restore', async () => {
    await seed(dataSet('a'));
    const file = await TestBed.inject(ExportBackupUseCase).execute();
    expect(JSON.parse(file).data.compositionReports).toEqual(dataSet('a').compositionReports);
    await store.replaceAll(dataSet('other'));
    await db.table('compositionReports').clear();

    await restoreFile(file);

    expect(await db.table('compositionReports').toArray()).toEqual(dataSet('a').compositionReports);
  });

  it('restores only the known fields of a composition report', async () => {
    const raw = JSON.parse(serializeBackup({ exportedAt: new Date(), data: dataSet('new') }));
    raw.data.compositionReports[0].extra = 'x';

    await restoreFile(JSON.stringify(raw));

    expect(await db.table('compositionReports').toArray()).toEqual(dataSet('new').compositionReports);
  });

  it('rejects an invalid composition report before any write and keeps the previous data', async () => {
    const original = dataSet('current');
    await seed(original);
    const raw = JSON.parse(serializeBackup({ exportedAt: new Date(), data: dataSet('new') }));
    raw.data.compositionReports[0].adiposeKg = 0;

    await expect(restoreFile(JSON.stringify(raw))).rejects.toMatchObject({
      name: 'InvalidBackupError',
      message: 'El archivo no es un respaldo de Forge válido.',
    });
    expect(await contents()).toEqual(original);
  });

  it('restores a version 8 backup, keeping its composition reports and clearing the saved plates', async () => {
    await seed(dataSet('current'));
    const { savedPlates: _plates, waterEntries: _water, ...legacy } = dataSet('legacy');
    const file = JSON.stringify({ format: 'forge-backup', version: 8, exportedAt: new Date(), data: legacy });

    await restoreFile(file);

    expect(await contents()).toEqual({ ...withoutFavorites(legacy), savedPlates: [], waterEntries: [] });
  });

  it('keeps the saved plates and the plate groups through export and restore', async () => {
    await seed(dataSet('a'));
    const file = await TestBed.inject(ExportBackupUseCase).execute();
    expect(JSON.parse(file).data.savedPlates).toEqual(dataSet('a').savedPlates);
    await store.replaceAll(dataSet('other'));

    await restoreFile(file);

    expect(await db.table('savedPlates').toArray()).toEqual(dataSet('a').savedPlates);
    expect(await db.table('mealEntries').toArray()).toEqual(dataSet('a').mealEntries);
  });

  it('restores only the known fields of a saved plate and of a plate group', async () => {
    const raw = JSON.parse(serializeBackup({ exportedAt: new Date(), data: dataSet('new') }));
    raw.data.savedPlates[0].extra = 'x';
    raw.data.savedPlates[0].items[0].note = 'y';
    raw.data.mealEntries[1].plate.extra = 'z';

    await restoreFile(JSON.stringify(raw));

    expect(await db.table('savedPlates').toArray()).toEqual(dataSet('new').savedPlates);
    expect(await db.table('mealEntries').toArray()).toEqual(dataSet('new').mealEntries);
  });

  it.each<[string, (raw: any) => void]>([
    ['a saved plate with no items', (raw) => (raw.data.savedPlates[0].items = [])],
    ['a saved plate with the same food twice', (raw) => (raw.data.savedPlates[0].items[1].foodId = raw.data.savedPlates[0].items[0].foodId)],
    ['a plate group without a name', (raw) => delete raw.data.mealEntries[1].plate.name],
    ['a water entry with zero ml', (raw) => (raw.data.waterEntries[0].ml = 0)],
    ['a water entry with a bad day', (raw) => (raw.data.waterEntries[0].day = '2026-13-01')],
    ['a food with a non-boolean favorite', (raw) => (raw.data.foods[0].favorite = 'true')],
    ['a saved plate with a non-boolean favorite', (raw) => (raw.data.savedPlates[0].favorite = 1)],
  ])('rejects %s before any write and keeps the previous data', async (_case, change) => {
    const original = dataSet('current');
    await seed(original);
    const raw = JSON.parse(serializeBackup({ exportedAt: new Date(), data: dataSet('new') }));
    change(raw);

    await expect(restoreFile(JSON.stringify(raw))).rejects.toMatchObject({
      name: 'InvalidBackupError',
      message: 'El archivo no es un respaldo de Forge válido.',
    });
    expect(await contents()).toEqual(original);
  });

  it('restores a version 9 backup, keeping its plates and clearing the water entries', async () => {
    await seed(dataSet('current'));
    const { waterEntries: _water, ...legacy } = dataSet('legacy');
    const file = JSON.stringify({ format: 'forge-backup', version: 9, exportedAt: new Date(), data: legacy });

    await restoreFile(file);

    expect(await contents()).toEqual({ ...withoutFavorites(legacy), waterEntries: [] });
  });

  it('keeps the water entries and the favorite flags through export and restore', async () => {
    await seed(dataSet('a'));
    const file = await TestBed.inject(ExportBackupUseCase).execute();
    expect(JSON.parse(file).data.waterEntries).toEqual(dataSet('a').waterEntries);
    await store.replaceAll(dataSet('other'));

    await restoreFile(file);

    expect(await db.table('waterEntries').toArray()).toEqual(dataSet('a').waterEntries);
    expect(await db.table('foods').toArray()).toEqual(dataSet('a').foods);
    expect(await db.table('savedPlates').toArray()).toEqual(dataSet('a').savedPlates);
  });

  it('restores only the known fields of a water entry', async () => {
    const raw = JSON.parse(serializeBackup({ exportedAt: new Date(), data: dataSet('new') }));
    raw.data.waterEntries[0].extra = 'x';

    await restoreFile(JSON.stringify(raw));

    expect(await db.table('waterEntries').toArray()).toEqual(dataSet('new').waterEntries);
  });

  it('a backup with two saved plates sharing a name key fails to restore and keeps the previous data', async () => {
    await seed(dataSet('old'));
    const incoming = dataSet('new');
    const duplicated: BackupData = { ...incoming, savedPlates: [incoming.savedPlates[0]!, { ...incoming.savedPlates[0]!, id: 'plate-other' }] };
    const parsed = parseBackup(serializeBackup({ exportedAt: new Date(), data: duplicated })).data;

    await expect(store.replaceAll(parsed)).rejects.toThrow();

    expect(await contents()).toEqual(dataSet('old'));
  });

  it('restores a version 5 backup, keeping its foods without a barcode or serving', async () => {
    await seed(dataSet('current'));
    const legacyFood = { id: 'food-legacy', name: 'Arroz viejo', nameKey: 'arroz viejo', kcalPer100g: 130, proteinPer100g: 2.7, carbsPer100g: 28, fatPer100g: 0.3, updatedAt: 5 };
    const raw = JSON.parse(serializeBackup({ exportedAt: new Date(), data: { ...dataSet('legacy'), foods: [legacyFood] } }));
    raw.version = 5;
    await store.replaceAll(parseBackup(JSON.stringify(raw)).data);

    expect((await store.readAll()).foods).toEqual([legacyFood]);
    expect(await db.table('foods').count()).toBe(1);
  });

  it('a version 7 backup with an invalid barcode is rejected and the previous data stays', async () => {
    await seed(dataSet('old'));
    const raw = JSON.parse(serializeBackup({ exportedAt: new Date(), data: dataSet('new') }));
    raw.data.foods[0].gtin = '7790040000000';

    expect(() => parseBackup(JSON.stringify(raw))).toThrow(InvalidBackupError);
    expect(await contents()).toEqual(dataSet('old'));
  });

  it('a backup with two foods sharing a barcode fails to restore and keeps the previous data', async () => {
    await seed(dataSet('old'));
    const incoming = dataSet('new');
    const duplicated: BackupData = { ...incoming, foods: [incoming.foods[0]!, { ...incoming.foods[0]!, id: 'food-other', name: 'Arroz other', nameKey: 'arroz other' }] };
    const parsed = parseBackup(serializeBackup({ exportedAt: new Date(), data: duplicated })).data;

    await expect(store.replaceAll(parsed)).rejects.toThrow();
    expect(await contents()).toEqual(dataSet('old'));
  });

  it('restores foods that carry no barcode: the absence does not collide', async () => {
    const incoming = dataSet('new');
    const { gtin: _gtin, servingGrams: _servingGrams, servingLabel: _servingLabel, ...plainFood } = incoming.foods[0]!;
    const without: BackupData = { ...incoming, foods: [plainFood, { ...plainFood, id: 'food-other', name: 'Pan', nameKey: 'pan' }] };

    await store.replaceAll(without);

    expect(await db.table('foods').count()).toBe(2);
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
