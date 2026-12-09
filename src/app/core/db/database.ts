import Dexie, { type Table } from 'dexie';

// Row shapes — minimal DB-layer types only.
// Domain entities live in each feature's domain/; mappers in data/ translate.
export interface ProfileRow {
  id: 'me';
  name: string;
  avatarBase64?: string;
  preferredUnit?: 'kg' | 'lb';
  createdAt: Date;
  updatedAt: Date;
}

export interface AuditEventRow {
  id: string;
  name: string;
  occurredAt: Date;
  sessionId?: string;
  payload: string; // JSON-serialized AuditEventPayload
}

export interface RoutineRow {
  id: string;
  name: string;
  description?: string;
  isActive: boolean;
  schedule: WeeklyScheduleRow | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Serialized shape of WeeklySchedule for DB storage. Each value is a TrainingDay.id. */
export interface WeeklyScheduleRow {
  monday?: string;
  tuesday?: string;
  wednesday?: string;
  thursday?: string;
  friday?: string;
  saturday?: string;
  sunday?: string;
}

/**
 * PersonalRecordRow — flat denormalized record for a PR.
 * Denormalized value fields match WorkedSetRow field names to enable mapper reuse.
 * D-7, ADR-14.
 */
export interface PersonalRecordRow {
  id: string;
  exerciseId: string;
  trackingType: string;
  workedSetId: string;
  achievedAt: Date;
  // Denormalized WorkedSet fields (match WorkedSetRow field names, D-7/R2)
  reps?: number;
  weightKg?: number;
  extraWeightKg?: number;
  durationSec?: number;
  distanceKm?: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface TrainingDayRow {
  id: string;
  routineId: string;
  name: string;
  label?: string;
  exercises: unknown;
  createdAt: Date;
  updatedAt: Date;
}

export interface ExerciseRow {
  id: string;
  name: string;
  muscleGroup: string;
  equipment?: string;
  trackingType: string;
  /** Optional — defaults to 'kg' for backward-compat. NOT indexed (no version bump needed). */
  weightUnit?: string;
  /** Optional — kg per plate on 'plates' exercises (S11); unset means 5 kg. NOT indexed (no version bump needed). */
  plateWeightKg?: number;
  isCustom: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface SessionRow {
  id: string;
  routineId: string;
  dayId: string;
  date: string;
  startedAt: Date;
  endedAt?: Date;
  status: string;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface WorkedSetRow {
  id: string;
  sessionId: string;
  exerciseId: string;
  type: string;
  isPR: boolean;
  createdAt: Date;
  targetSetIndex?: number;
  note?: string;
  // weight-reps fields
  reps?: number;
  weightKg?: number;
  // bodyweight-reps fields
  extraWeightKg?: number;
  // time fields
  durationSec?: number;
  // distance-time fields
  distanceKm?: number;
}

export interface ActivityRow {
  id: string;
  name: string;
  type: 'walk' | 'bike' | 'run';
  startedAt: number | null;
  importedAt: number;
  stats: {
    distanceMeters: number;
    elapsedSeconds: number | null;
    movingSeconds: number | null;
    avgSpeedKmh: number | null;
    elevationGainMeters: number | null;
  };
}

export interface ActivityTrackRow {
  activityId: string;
  points: {
    lat: number;
    lon: number;
    ele: number | null;
    time: number | null;
  }[];
}

export interface HealthRangeRow {
  avg: number;
  min: number;
  max: number;
  samples: number;
}

/** Resumen de un día de salud; `id` es el día local AAAA-MM-DD. */
export interface HealthDayRow {
  id: string;
  steps: number | null;
  distanceMeters: number | null;
  caloriesKcal: number | null;
  heartRate: HealthRangeRow | null;
  oxygenSaturation: HealthRangeRow | null;
  syncedAt: number;
}

/** Peso y medidas cargados a mano; `id` es el día local AAAA-MM-DD, uno por día. */
export interface BodyEntryRow {
  id: string;
  weightKg: number | null;
  waistCm: number | null;
  hipCm: number | null;
  chestCm: number | null;
  armCm: number | null;
  thighCm: number | null;
  calfCm: number | null;
  updatedAt: number;
}

/** Alimento del catálogo; los valores son cada 100 g. `nameKey` es único (sin mayúsculas ni tildes). */
export interface FoodRow {
  id: string;
  name: string;
  nameKey: string;
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  /** Código de barras del envase (GTIN): solo dígitos, único cuando está. Ausente = sin código. */
  gtin?: string;
  /** Gramos de la porción que declara el envase. */
  servingGrams?: number;
  /** Medida casera tal como la escribe el envase, texto libre. */
  servingLabel?: string;
  /** Marcado con estrella; ausente = no favorito. NOT indexed (no version bump needed). */
  favorite?: boolean;
  updatedAt: number;
}

/** Comida registrada con una copia de los valores del alimento; `day` es el día local AAAA-MM-DD. */
export interface MealEntryRow {
  id: string;
  day: string;
  meal: 'breakfast' | 'lunch' | 'teaTime' | 'dinner' | 'snack';
  foodId: string | null;
  foodName: string;
  grams: number;
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  /** Plato con el que se cargó la comida; ausente en las cargadas sueltas. */
  plate?: { groupId: string; name: string };
  updatedAt: number;
}

/** Plato guardado: alimentos del catálogo con sus gramos. `nameKey` es único (sin mayúsculas ni tildes). */
export interface SavedPlateRow {
  id: string;
  name: string;
  nameKey: string;
  items: readonly { foodId: string; grams: number }[];
  /** Marcado con estrella; ausente = no favorito. NOT indexed (no version bump needed). */
  favorite?: boolean;
  updatedAt: number;
}

/** Registro de agua: `day` es el día local AAAA-MM-DD y `ml` un entero mayor a 0. */
export interface WaterEntryRow {
  id: string;
  day: string;
  ml: number;
  createdAt: number;
}

/** Ajustes nutricionales: un solo registro por instalación (`id: 'me'`); los campos son los de `NutritionSettings`. */
export interface NutritionSettingsRow {
  id: 'me';
  sex: 'male' | 'female';
  /** Día AAAA-MM-DD. */
  birthDate: string;
  heightCm: number;
  activityLevel: 'sedentary' | 'light' | 'moderate' | 'high' | 'very_high';
  goal: 'lose' | 'maintain' | 'gain';
  /** Solo cuando el objetivo es bajar. */
  losePacePct?: 0.5 | 1;
  proteinPerKg: number;
  /** Metas pisadas a mano; ausente = usar la calculada. */
  kcalOverride?: number;
  proteinOverrideG?: number;
  carbsOverrideG?: number;
  fatOverrideG?: number;
  updatedAt: number;
}

/** Informe de composición corporal (5 masas de Kerr); `id` es el día AAAA-MM-DD, uno por día. */
export interface CompositionReportRow {
  id: string;
  adiposeKg: number;
  muscleKg: number;
  boneKg: number;
  residualKg: number;
  skinKg: number;
  sumSixSkinfoldsMm: number | null;
  updatedAt: number;
}

export class ForgeDatabase extends Dexie {
  profile!: Table<ProfileRow, string>;
  routines!: Table<RoutineRow, string>;
  trainingDays!: Table<TrainingDayRow, string>;
  exercises!: Table<ExerciseRow, string>;
  sessions!: Table<SessionRow, string>;
  workedSets!: Table<WorkedSetRow, string>;
  personalRecords!: Table<PersonalRecordRow, string>;
  auditEvents!: Table<AuditEventRow, string>;
  activities!: Table<ActivityRow, string>;
  activityTracks!: Table<ActivityTrackRow, string>;
  healthDaily!: Table<HealthDayRow, string>;
  bodyEntries!: Table<BodyEntryRow, string>;
  foods!: Table<FoodRow, string>;
  mealEntries!: Table<MealEntryRow, string>;
  nutritionSettings!: Table<NutritionSettingsRow, string>;
  compositionReports!: Table<CompositionReportRow, string>;
  savedPlates!: Table<SavedPlateRow, string>;
  waterEntries!: Table<WaterEntryRow, string>;

  constructor() {
    super('forge');

    // v1 — original schema (keep intact for upgrade chain, ADR-14/D-8/R3)
    this.version(1).stores({
      profile: 'id',
      routines: 'id, isActive',
      trainingDays: 'id, routineId',
      exercises: 'id, muscleGroup, isCustom, name',
      sessions: 'id, date, routineId, dayId, status',
      workedSets: 'id, sessionId, exerciseId',
    });

    // v2 — additive-only: new personalRecords table + isPR index on workedSets.
    // No .upgrade() callback needed (single-user install, no existing PR data). D-8.
    this.version(2).stores({
      workedSets: 'id, sessionId, exerciseId, isPR',
      personalRecords: 'id, exerciseId, trackingType, achievedAt',
    });

    // v3 — additive-only: new auditEvents table + startedAt index on sessions. D-1, ADR-16.
    // No .upgrade() callback needed: auditEvents is brand new; startedAt already exists on rows
    // but was not indexed. Additive index addition is safe in Dexie.
    this.version(3).stores({
      sessions: 'id, date, routineId, dayId, status, startedAt',
      auditEvents: 'id, name, occurredAt, sessionId',
    });

    // v4 — solo agrega tablas. Los puntos se guardan aparte para no cargarlos al listar.
    this.version(4).stores({
      activities: 'id, startedAt, importedAt',
      activityTracks: 'activityId',
    });

    // v5 — solo agrega la tabla de resúmenes diarios de salud.
    this.version(5).stores({
      healthDaily: 'id, syncedAt',
    });

    // v6 — solo agrega la tabla de registros corporales (peso y medidas) cargados a mano.
    this.version(6).stores({
      bodyEntries: 'id',
    });

    // v7 — solo agrega el catálogo de alimentos (nombre único) y las comidas registradas por día.
    this.version(7).stores({
      foods: 'id, &nameKey',
      mealEntries: 'id, day',
    });

    // v8 — el código de barras del envase es opcional y único. Lo es solo cuando está: una fila sin
    // `gtin` no entra al índice, así que dos alimentos sin código no chocan y las filas v7 siguen
    // como estaban.
    this.version(8).stores({
      foods: 'id, &nameKey, &gtin',
    });

    // v9 — solo agrega la tabla de ajustes nutricionales (un solo registro). Nada de lo anterior cambia.
    this.version(9).stores({
      nutritionSettings: 'id',
    });

    // v10 — solo agrega la tabla de informes de composición corporal (uno por día). Nada de lo anterior cambia.
    this.version(10).stores({
      compositionReports: 'id',
    });

    // v11 — solo agrega la tabla de platos guardados (nombre único). Nada de lo anterior cambia.
    this.version(11).stores({
      savedPlates: 'id, &nameKey',
    });

    // v12 — solo agrega la tabla de registros de agua por día. El favorito de alimentos y platos es un
    // campo opcional sin índice: ninguna fila existente cambia.
    this.version(12).stores({
      waterEntries: 'id, day',
    });
  }
}
