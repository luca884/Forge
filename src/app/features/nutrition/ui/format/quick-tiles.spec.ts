import type { Food } from '../../domain/food.entity';
import type { SavedPlate } from '../../domain/saved-plate.entity';
import { quickTiles } from './quick-tiles';

const TODAY = '2026-03-31';
const food = (id: string, name: string, change: Partial<Food> = {}): Food => ({
  id, name, nameKey: name.toLowerCase(), kcalPer100g: 100, proteinPer100g: 1, carbsPer100g: 1, fatPer100g: 1, updatedAt: 1, ...change,
});
const plate = (id: string, name: string, change: Partial<SavedPlate> = {}): SavedPlate => ({
  id, name, nameKey: name.toLowerCase(), items: [{ foodId: 'a', grams: 200 }], updatedAt: 1, ...change,
});
const log = (foodId: string, grams: number, extra: object = {}) => ({ day: TODAY, foodId, foodName: foodId, grams, updatedAt: 1, ...extra });

describe('quickTiles', () => {
  const foods = [food('a', 'Avena', { favorite: true }), food('b', 'Banana', { servingGrams: 120 }), food('c', 'Cacao')];

  it('shows the last grams of a food, else its serving, else 100 g, with their kcal', () => {
    const catalog = [...foods, food('d', 'Dátil', { favorite: true, servingGrams: 30 }), food('e', 'Eneldo', { favorite: true })];
    const { favorites, frequent } = quickTiles(catalog, [], [log('a', 50)], TODAY);
    expect(favorites.map((t) => [t.name, t.grams, t.meta])).toEqual([
      ['Avena', 50, '50 g · 50 kcal'],
      ['Dátil', 30, '30 g · 30 kcal'],
      ['Eneldo', 100, '100 g · 100 kcal'],
    ]);
    expect(frequent.map((t) => [t.name, t.favorite])).toEqual([['Avena', true]]);
  });

  it('resolves frequent plates by name, skips what is no longer in the catalog and lists favorite plates', () => {
    const plates = [plate('p1', 'Guiso', { favorite: true }), plate('p2', 'Tarta')];
    const entries = [
      log('x', 1, { plate: { groupId: 'g1', name: 'Guiso' } }),
      log('x', 1, { plate: { groupId: 'g2', name: 'Plato borrado' } }),
      log('gone', 80),
      log('b', 100),
    ];
    const { frequent, favorites } = quickTiles(foods, plates, entries, TODAY);
    expect(frequent.map((t) => [t.kind, t.id, t.meta])).toEqual([['food', 'b', '100 g · 100 kcal'], ['plate', 'p1', 'Plato · 200 kcal']]);
    expect(favorites.map((t) => [t.kind, t.id, t.favorite])).toEqual([['food', 'a', true], ['plate', 'p1', true]]);
  });

  it('keeps the top 6 of what can be shown and is empty without history or stars', () => {
    const many = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => food(id, id));
    expect(quickTiles(many, [], many.map((f) => log(f.id, 10)), TODAY).frequent).toHaveLength(6);
    expect(quickTiles(many, [], [], TODAY)).toEqual({ frequent: [], favorites: [] });
  });
});
