import type { MealEntry } from '../meal-entry.entity';

/** Lo que Frecuentes necesita de un registro de comida. */
export type QuickEntry = Pick<MealEntry, 'day' | 'foodId' | 'foodName' | 'grams' | 'updatedAt' | 'plate'>;

export interface FrequentItem {
  readonly kind: 'food' | 'plate';
  /** El id del alimento, o el nombre del plato. */
  readonly key: string;
  /** El último nombre del alimento, o el nombre del plato. */
  readonly label: string;
  readonly count: number;
  /** Gramos del último registro del alimento; los platos no llevan. */
  readonly grams: number | null;
}

export const FREQUENT_WINDOW_DAYS = 28;
export const FREQUENT_DEFAULT_LIMIT = 6;

interface Tally {
  readonly kind: 'food' | 'plate';
  readonly key: string;
  /** Un plato cuenta una vez por carga: sus registros comparten `groupId`. */
  readonly plateGroups: Set<string>;
  foodLogs: number;
  latest: QuickEntry;
}

/** El día AAAA-MM-DD, `days` días antes de `day`. */
function daysBefore(day: string, days: number): string {
  const [year, month, date] = day.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(year, month - 1, date - days)).toISOString().slice(0, 10);
}

/** Más reciente: por día y luego por última actualización. */
function isNewer(a: QuickEntry, b: QuickEntry): boolean {
  return a.day !== b.day ? a.day > b.day : a.updatedAt > b.updatedAt;
}

function recency(a: QuickEntry, b: QuickEntry): number {
  return isNewer(a, b) ? -1 : isNewer(b, a) ? 1 : 0;
}

function countOf(tally: Tally): number {
  return tally.kind === 'plate' ? tally.plateGroups.size : tally.foodLogs;
}

/**
 * Los alimentos y platos más registrados en los últimos 28 días (hoy incluido). Un alimento cuenta
 * una vez por registro; un plato, una vez por carga. Empata por uso más reciente y luego por nombre.
 */
export function frequentItems(
  entries: readonly QuickEntry[],
  today: string,
  options: { readonly limit?: number } = {},
): FrequentItem[] {
  const oldest = daysBefore(today, FREQUENT_WINDOW_DAYS - 1);
  const tallies = new Map<string, Tally>();
  for (const entry of entries) {
    if (entry.day < oldest || entry.day > today) continue;
    const kind = entry.plate === undefined ? 'food' : 'plate';
    const key = entry.plate?.name ?? entry.foodId;
    if (key === null) continue;
    const id = `${kind}:${key}`;
    const tally = tallies.get(id) ?? { kind, key, plateGroups: new Set<string>(), foodLogs: 0, latest: entry };
    if (entry.plate === undefined) tally.foodLogs += 1;
    else tally.plateGroups.add(entry.plate.groupId);
    if (isNewer(entry, tally.latest)) tally.latest = entry;
    tallies.set(id, tally);
  }
  return [...tallies.values()]
    .map((tally) => ({ tally, label: tally.kind === 'plate' ? tally.key : tally.latest.foodName }))
    .sort(
      (a, b) =>
        countOf(b.tally) - countOf(a.tally) || recency(a.tally.latest, b.tally.latest) || a.label.localeCompare(b.label),
    )
    .slice(0, options.limit ?? FREQUENT_DEFAULT_LIMIT)
    .map(({ tally, label }) => ({
      kind: tally.kind,
      key: tally.key,
      label,
      count: countOf(tally),
      grams: tally.kind === 'food' ? tally.latest.grams : null,
    }));
}
