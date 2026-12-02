import type { ActivitySummary } from '@features/activities/domain/activity.repository';
import type { BodyEntry } from '@features/health/domain/body-entry.entity';
import { localDayId } from '@features/health/domain/local-day';
import type { Meal, MealEntry } from '@features/nutrition/domain/meal-entry.entity';
import type { Session } from '@features/training/domain/session.entity';

type DiaryEntry =
  | { readonly kind: 'session'; readonly startedAt: number; readonly session: Session }
  | { readonly kind: 'activity'; readonly startedAt: number | null; readonly activity: ActivitySummary }
  | { readonly kind: 'meal'; readonly meal: Meal; readonly entry: MealEntry }
  | { readonly kind: 'body'; readonly entry: BodyEntry };

export interface DiaryDay {
  readonly day: string;
  readonly entries: readonly DiaryEntry[];
}

interface DiarySources {
  readonly sessions: readonly Session[];
  readonly meals: readonly MealEntry[];
  readonly bodies: readonly BodyEntry[];
  readonly activities: readonly ActivitySummary[];
}

function compareEntries(a: DiaryEntry, b: DiaryEntry): number {
  const aTime = 'startedAt' in a ? a.startedAt : null;
  const bTime = 'startedAt' in b ? b.startedAt : null;
  if (aTime === null) return bTime === null ? 0 : 1;
  if (bTime === null) return -1;
  return bTime - aTime;
}

/** Días locales, del más reciente al más antiguo. Dentro de cada día, los registros con hora
 * van primero (del más reciente al más antiguo); los demás conservan el orden de incorporación. */
export function groupDiary(sources: DiarySources, fromDay: string, toDay: string): readonly DiaryDay[] {
  const byDay = new Map<string, DiaryEntry[]>();
  const add = (day: string, entry: DiaryEntry): void => {
    if (day < fromDay || day > toDay) return;
    const entries = byDay.get(day);
    if (entries) entries.push(entry);
    else byDay.set(day, [entry]);
  };

  for (const session of sources.sessions) {
    add(localDayId(session.startedAt), { kind: 'session', startedAt: session.startedAt.getTime(), session });
  }
  for (const activity of sources.activities) {
    // Como en Recorridos, si falta el inicio se ubica por el día de importación, sin mostrar su hora.
    const day = localDayId(new Date(activity.startedAt ?? activity.importedAt));
    add(day, { kind: 'activity', startedAt: activity.startedAt, activity });
  }
  for (const entry of sources.meals) {
    add(entry.day, { kind: 'meal', meal: entry.meal, entry });
  }
  for (const entry of sources.bodies) {
    add(entry.id, { kind: 'body', entry });
  }

  return [...byDay]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([day, entries]) => ({ day, entries: entries.sort(compareEntries) }));
}
