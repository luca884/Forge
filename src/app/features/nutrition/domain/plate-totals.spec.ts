import type { Food } from './food.entity';
import { plateTotals } from './plate-totals';

const food = (id: string, change: Partial<Food> = {}): Food => ({
  id,
  name: `Alimento ${id}`,
  nameKey: `alimento ${id}`,
  kcalPer100g: 350,
  proteinPer100g: 12,
  carbsPer100g: 70,
  fatPer100g: 1.5,
  updatedAt: 5,
  ...change,
});
const chicken = food('f2', { kcalPer100g: 165, proteinPer100g: 31, carbsPer100g: 0, fatPer100g: 3.6 });

describe('plateTotals', () => {
  it('adds the nutrients of every item, per-food rounded to one decimal like a logged meal', () => {
    const result = plateTotals({ items: [{ foodId: 'f1', grams: 150 }, { foodId: 'f2', grams: 120 }] }, [food('f1'), chicken]);
    // f1: 525 kcal, 18 P, 105 C, 2.3 F (2.25 -> 2.3); f2: 198 kcal, 37.2 P, 0 C, 4.3 F (4.32 -> 4.3)
    expect(result).toEqual({ totals: { kcal: 723, protein: 55.2, carbs: 105, fat: 6.6 }, missingFoodIds: [] });
  });

  it('reports a food that is no longer in the catalog instead of counting it as zero', () => {
    const result = plateTotals({ items: [{ foodId: 'f1', grams: 100 }, { foodId: 'gone', grams: 80 }] }, [food('f1')]);
    expect(result).toEqual({ totals: { kcal: 350, protein: 12, carbs: 70, fat: 1.5 }, missingFoodIds: ['gone'] });
  });

  it('gives zero totals and every id missing when the catalog is empty', () => {
    const result = plateTotals({ items: [{ foodId: 'a', grams: 10 }, { foodId: 'b', grams: 20 }] }, []);
    expect(result).toEqual({ totals: { kcal: 0, protein: 0, carbs: 0, fat: 0 }, missingFoodIds: ['a', 'b'] });
  });
});
