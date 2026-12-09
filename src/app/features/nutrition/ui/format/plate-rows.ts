import { totalNutrients, type MealEntry, type Nutrients } from '../../domain/meal-entry.entity';
import type { PlateGroup } from '../../domain/plate-group';

export type MealRow =
  | { readonly kind: 'entry'; readonly id: string; readonly entry: MealEntry }
  | {
    readonly kind: 'plate';
    /** El id del grupo del plato. */
    readonly id: string;
    readonly plate: PlateGroup;
    readonly entries: readonly MealEntry[];
    readonly totals: Nutrients;
  };

/**
 * Las comidas de un momento, con las de un mismo plato juntas bajo su nombre y su subtotal. Cada
 * grupo ocupa el lugar de su primer registro; las comidas sueltas quedan como están.
 */
export function mealRows(entries: readonly MealEntry[]): MealRow[] {
  const groups = new Map<string, MealEntry[]>();
  for (const entry of entries) {
    if (entry.plate !== undefined) groups.set(entry.plate.groupId, [...(groups.get(entry.plate.groupId) ?? []), entry]);
  }
  const placed = new Set<string>();
  return entries.flatMap((entry): MealRow[] => {
    const plate = entry.plate;
    if (plate === undefined) return [{ kind: 'entry', id: entry.id, entry }];
    if (placed.has(plate.groupId)) return [];
    placed.add(plate.groupId);
    const members = groups.get(plate.groupId) ?? [entry];
    return [{ kind: 'plate', id: plate.groupId, plate, entries: members, totals: totalNutrients(members) }];
  });
}
