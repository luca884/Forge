import { NUTRITION_SETTINGS_ID, nutritionSettingsValidationError } from '@features/nutrition/domain/nutrition-settings-validation';
import { isGtin } from '@features/nutrition/domain/food-barcode';
import { MAX_SERVING_LABEL_LENGTH } from '@features/nutrition/domain/food.entity';
import { MAX_MEAL_GRAMS } from '@features/nutrition/domain/meal-entry.entity';
import { pickPlateGroup, plateGroupValidationError, type PlateGroup } from '@features/nutrition/domain/plate-group';
import { pickWaterEntry, waterEntryValidationError, type WaterEntry } from '@features/nutrition/domain/water-entry.entity';
import { pickSavedPlate, type SavedPlateInput } from '@features/nutrition/domain/saved-plate.entity';
import { collapseName, savedPlateNameKey, savedPlateValidationError } from '@features/nutrition/domain/saved-plate-validation';
import { DomainError } from '../errors/domain-error';
import { bodyEntryValidationError } from './body-entry-validation';
import { compositionReportValidationError, pickCompositionReport, type CompositionReportFields } from './composition-report-validation';

/**
 * Forge backup file: every table of the local database, as JSON.
 *
 * The file format is a persisted contract: a backup written today must still restore after the app
 * changes. Bump BACKUP_VERSION when the shape of `data` changes, and teach parseBackup to read the
 * older versions it replaces.
 */
export const BACKUP_FORMAT = 'forge-backup';
export const BACKUP_VERSION = 10;
const OLDEST_BACKUP_VERSION = 1;

/** Tables in the backup, named as the database names them. */
export const BACKUP_TABLES = [
  'profile',
  'routines',
  'trainingDays',
  'exercises',
  'sessions',
  'workedSets',
  'personalRecords',
  'auditEvents',
  'activities',
  'activityTracks',
  'healthDaily',
  'bodyEntries',
  'foods',
  'mealEntries',
  'nutritionSettings',
  'compositionReports',
  'savedPlates',
  'waterEntries',
] as const;

export type BackupTable = (typeof BACKUP_TABLES)[number];

/** Versión del respaldo en que apareció cada tabla; un archivo más viejo la trae vacía. */
const TABLE_ADDED_IN: Readonly<Partial<Record<BackupTable, number>>> = {
  activities: 2,
  activityTracks: 2,
  healthDaily: 3,
  bodyEntries: 4,
  foods: 5,
  mealEntries: 5,
  nutritionSettings: 7,
  compositionReports: 8,
  savedPlates: 9,
  waterEntries: 10,
};

/** Versión del respaldo en que apareció el favorito de alimentos y platos; antes ese campo no existía. */
const FAVORITE_ADDED_IN = 10;

/** Cada fila conserva su clave primaria; el códec solo reconstruye campos Date. */
export type BackupRow<Table extends BackupTable = BackupTable> = Readonly<Record<string, unknown>> &
  (Table extends 'activityTracks' ? { readonly activityId: string } : { readonly id: string });

export type BackupData = { readonly [Table in BackupTable]: readonly BackupRow<Table>[] };

export interface Backup {
  readonly exportedAt: Date;
  readonly data: BackupData;
}

/**
 * Fields stored as Date in each table. JSON turns them into ISO strings; parseBackup turns them back.
 * `optional` dates may be missing (a session in progress has no endedAt).
 */
interface DateFields {
  readonly required: readonly string[];
  readonly optional?: readonly string[];
}

const DATE_FIELDS: Readonly<Record<BackupTable, DateFields>> = {
  profile: { required: ['createdAt', 'updatedAt'] },
  routines: { required: ['createdAt', 'updatedAt'] },
  trainingDays: { required: ['createdAt', 'updatedAt'] },
  exercises: { required: ['createdAt', 'updatedAt'] },
  sessions: { required: ['startedAt', 'createdAt', 'updatedAt'], optional: ['endedAt'] },
  workedSets: { required: ['createdAt'] },
  personalRecords: { required: ['achievedAt', 'createdAt', 'updatedAt'] },
  auditEvents: { required: ['occurredAt'] },
  // Estas fechas y los tiempos de los puntos son números (milisegundos), no Date.
  activities: { required: [] },
  activityTracks: { required: [] },
  healthDaily: { required: [] },
  bodyEntries: { required: [] },
  foods: { required: [] },
  mealEntries: { required: [] },
  nutritionSettings: { required: [] },
  compositionReports: { required: [] },
  savedPlates: { required: [] },
  waterEntries: { required: [] },
};

const INVALID_MESSAGE = 'El archivo no es un respaldo de Forge válido.';
const NEWER_MESSAGE = 'Este respaldo es de una versión más nueva de Forge. Actualizá la app y probá de nuevo.';

/** The file cannot be restored. Its message is meant for the user. */
export class InvalidBackupError extends DomainError {
  constructor(message: string = INVALID_MESSAGE) {
    super(message, 'InvalidBackupError');
  }
}

export function serializeBackup(backup: Backup): string {
  // Dates serialize themselves as ISO strings (Date#toJSON).
  return JSON.stringify({ format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: backup.exportedAt, data: backup.data });
}

/** Reads a backup file. Throws InvalidBackupError, without partial results, when anything is off. */
export function parseBackup(text: string): Backup {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new InvalidBackupError();
  }
  if (!isObject(raw) || raw['format'] !== BACKUP_FORMAT || typeof raw['version'] !== 'number') {
    throw new InvalidBackupError();
  }
  const version = raw['version'];
  if (version > BACKUP_VERSION) throw new InvalidBackupError(NEWER_MESSAGE);
  if (!Number.isInteger(version) || version < OLDEST_BACKUP_VERSION) throw new InvalidBackupError();

  const rawData = raw['data'];
  if (!isObject(rawData)) throw new InvalidBackupError();

  const data = Object.fromEntries(
    BACKUP_TABLES.map((table) => {
      if (version < (TABLE_ADDED_IN[table] ?? OLDEST_BACKUP_VERSION)) {
        return [table, []];
      }
      const rows = rawData[table];
      if (!Array.isArray(rows)) throw new InvalidBackupError();
      if (table === 'nutritionSettings' && rows.length > 1) throw new InvalidBackupError();
      return [table, rows.map((row) => reviveRow(row, table, version))];
    }),
  ) as unknown as BackupData;

  return { exportedAt: toDate(raw['exportedAt']), data };
}

function reviveRow(rawRow: unknown, table: BackupTable, version: number): BackupRow {
  if (!isObject(rawRow)) throw new InvalidBackupError();
  // Un respaldo anterior a la versión 10 no define el favorito: lo que traiga ese campo se ignora, no se rechaza.
  const { favorite: _unknownBefore10, ...withoutFavorite } = rawRow;
  const row = version < FAVORITE_ADDED_IN && (table === 'foods' || table === 'savedPlates') ? withoutFavorite : rawRow;
  const key = row[table === 'activityTracks' ? 'activityId' : 'id'];
  if (typeof key !== 'string' || key === '') throw new InvalidBackupError();
  if (table === 'bodyEntries' && bodyEntryValidationError(row) !== null) throw new InvalidBackupError();
  if (table === 'foods') assertFoodPackage(row);
  if (table === 'nutritionSettings') assertNutritionSettings(row);
  // Los informes (versión 8) se validan como al cargarlos y se reconstruyen campo por campo.
  if (table === 'compositionReports') {
    if (compositionReportValidationError(row) !== null) throw new InvalidBackupError();
    // El spread da una forma anónima, asignable a la fila genérica del respaldo.
    return { ...pickCompositionReport(row as unknown as CompositionReportFields) };
  }
  // Los platos guardados (versión 9) se validan como al guardarlos y se reconstruyen campo por campo.
  if (table === 'savedPlates') return { ...pickSavedPlateRow(row) };
  // Los registros de agua (versión 10) se validan como al cargarlos y se reconstruyen campo por campo.
  if (table === 'waterEntries') {
    if (waterEntryValidationError(row) !== null) throw new InvalidBackupError();
    return { ...pickWaterEntry(row as unknown as WaterEntry) };
  }
  const revived: Record<string, unknown> = { ...row };
  if (table === 'mealEntries' && row['plate'] !== undefined) revived['plate'] = pickValidPlateGroup(row['plate']);
  const { required, optional = [] } = DATE_FIELDS[table];
  for (const field of required) revived[field] = toDate(row[field]);
  for (const field of optional) {
    if (field in row && row[field] !== undefined) revived[field] = toDate(row[field]);
  }
  return revived as BackupRow;
}

/**
 * Lo que el envase agrega al alimento (versión 6). Cada campo se valida solo si viene: un respaldo
 * viejo no los trae y se restaura igual. Vienen tal como los escribió `createFood`: el código ya
 * normalizado y con su dígito verificador, los gramos de la porción mayores a 0 y la medida casera
 * nunca vacía y siempre junto a sus gramos.
 */
function assertFoodPackage(row: Record<string, unknown>): void {
  const { gtin, servingGrams, servingLabel, favorite } = row;
  if (favorite !== undefined && typeof favorite !== 'boolean') throw new InvalidBackupError();
  if (gtin !== undefined && (typeof gtin !== 'string' || !isGtin(gtin))) throw new InvalidBackupError();
  if (servingGrams !== undefined && !isServingGrams(servingGrams)) throw new InvalidBackupError();
  if (servingLabel === undefined) return;
  if (!isServingLabel(servingLabel) || servingGrams === undefined) throw new InvalidBackupError();
}

/** El nombre y su clave tienen que venir como los dejó `createSavedPlate`: la clave es la que hace único al plato. */
function pickSavedPlateRow(row: Record<string, unknown>): ReturnType<typeof pickSavedPlate> {
  const { name, nameKey } = row;
  if (savedPlateValidationError(row) !== null || typeof name !== 'string') throw new InvalidBackupError();
  if (name !== collapseName(name) || nameKey !== savedPlateNameKey(name)) throw new InvalidBackupError();
  return pickSavedPlate(row as unknown as SavedPlateInput);
}

/** El grupo de plato de una comida (versión 9), con la misma validación que al registrarla. */
function pickValidPlateGroup(plate: unknown): PlateGroup {
  if (plateGroupValidationError(plate) !== null) throw new InvalidBackupError();
  return pickPlateGroup(plate as PlateGroup);
}

/** Los ajustes nutricionales (versión 7) son un solo registro, con la misma validación que al cargarlos. */
function assertNutritionSettings(row: Record<string, unknown>): void {
  if (row['id'] !== NUTRITION_SETTINGS_ID || nutritionSettingsValidationError(row) !== null) throw new InvalidBackupError();
}

function isServingGrams(value: unknown): boolean {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= MAX_MEAL_GRAMS;
}

function isServingLabel(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const label = value.trim();
  return label !== '' && label.length <= MAX_SERVING_LABEL_LENGTH;
}

function toDate(value: unknown): Date {
  if (typeof value !== 'string') throw new InvalidBackupError();
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new InvalidBackupError();
  return date;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
