import type { MealEntry } from '../../domain/meal-entry.entity';
import { mealRows } from './plate-rows';

const entry = (id: string, change: Partial<MealEntry> = {}): MealEntry => ({
  id, day: '2026-01-02', meal: 'lunch', foodId: id, foodName: `Alimento ${id}`, grams: 100,
  kcalPer100g: 100, proteinPer100g: 10, carbsPer100g: 20, fatPer100g: 1, updatedAt: 1, ...change,
});
const g1 = { groupId: 'g1', name: 'Fideos con pollo' };

describe('mealRows', () => {
  it('returns loose entries as they are, in order', () => {
    expect(mealRows([entry('a'), entry('b')]).map((row) => [row.kind, row.id])).toEqual([['entry', 'a'], ['entry', 'b']]);
    expect(mealRows([])).toEqual([]);
  });

  it('groups the entries of one plate where its first entry is, with their subtotal', () => {
    const rows = mealRows([
      entry('a'), entry('p1', { plate: g1, grams: 200 }), entry('b'), entry('p2', { plate: g1, grams: 50, kcalPer100g: 165 }),
    ]);
    expect(rows.map((row) => [row.kind, row.id])).toEqual([['entry', 'a'], ['plate', 'g1'], ['entry', 'b']]);
    const group = rows[1];
    if (group?.kind !== 'plate') throw new Error('expected a plate row');
    expect(group.plate).toEqual(g1);
    expect(group.entries.map(({ id }) => id)).toEqual(['p1', 'p2']);
    expect(group.totals).toEqual({ kcal: 282.5, protein: 25, carbs: 50, fat: 2.5 });
  });

  it('keeps two plates with different groups apart, even with the same name', () => {
    const rows = mealRows([entry('a', { plate: g1 }), entry('b', { plate: { ...g1, groupId: 'g2' } })]);
    expect(rows.map((row) => row.id)).toEqual(['g1', 'g2']);
  });
});
