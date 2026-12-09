import { frequentItems, type QuickEntry } from './frequent-items';

const TODAY = '2026-03-31';
let seq = 0;
const entry = (change: Partial<QuickEntry> = {}): QuickEntry => ({
  day: TODAY,
  foodId: 'f1',
  foodName: 'Arroz',
  grams: 100,
  updatedAt: ++seq,
  ...change,
});
const plateEntry = (groupId: string, name: string, change: Partial<QuickEntry> = {}): QuickEntry =>
  entry({ foodId: `ing-${seq}`, foodName: `Ingrediente ${seq}`, plate: { groupId, name }, ...change });

describe('frequentItems', () => {
  it('counts logs per food and orders by count', () => {
    const result = frequentItems(
      [entry({ foodId: 'a', foodName: 'Pan' }), entry({ foodId: 'b', foodName: 'Queso' }), entry({ foodId: 'b', foodName: 'Queso' })],
      TODAY,
    );
    expect(result.map((i) => [i.kind, i.key, i.label, i.count])).toEqual([
      ['food', 'b', 'Queso', 2],
      ['food', 'a', 'Pan', 1],
    ]);
  });

  it('includes day 27 ago and ignores day 28 ago', () => {
    const result = frequentItems(
      [entry({ foodId: 'in', foodName: 'Dentro', day: '2026-03-04' }), entry({ foodId: 'out', foodName: 'Fuera', day: '2026-03-03' })],
      TODAY,
    );
    expect(result.map((i) => i.key)).toEqual(['in']);
  });

  it('ignores entries after today', () => {
    expect(frequentItems([entry({ day: '2026-04-01' })], TODAY)).toEqual([]);
  });

  it('counts a plate once per group, keyed by plate name', () => {
    const result = frequentItems(
      [
        plateEntry('g1', 'Guiso'),
        plateEntry('g1', 'Guiso'),
        plateEntry('g1', 'Guiso'),
        plateEntry('g2', 'Guiso', { day: '2026-03-30' }),
        entry({ foodId: 'a', foodName: 'Pan' }),
      ],
      TODAY,
    );
    expect(result.map((i) => [i.kind, i.key, i.label, i.count, i.grams])).toEqual([
      ['plate', 'Guiso', 'Guiso', 2, null],
      ['food', 'a', 'Pan', 1, 100],
    ]);
  });

  it('skips entries without foodId and does not mix a food with a plate of the same name', () => {
    const result = frequentItems(
      [entry({ foodId: null, foodName: 'Borrado' }), entry({ foodId: 'Guiso', foodName: 'Guiso' }), plateEntry('g1', 'Guiso')],
      TODAY,
    );
    expect(result.map((i) => [i.kind, i.key, i.count])).toEqual([
      ['plate', 'Guiso', 1],
      ['food', 'Guiso', 1],
    ]);
  });

  it('uses the grams and name of the most recent log', () => {
    const result = frequentItems(
      [
        entry({ day: TODAY, updatedAt: 1, grams: 150, foodName: 'Arroz nuevo' }),
        entry({ day: '2026-03-20', updatedAt: 99, grams: 80, foodName: 'Arroz viejo' }),
        entry({ day: TODAY, updatedAt: 0, grams: 60, foodName: 'Arroz más viejo' }),
      ],
      TODAY,
    );
    expect(result).toEqual([{ kind: 'food', key: 'f1', label: 'Arroz nuevo', count: 3, grams: 150 }]);
  });

  it('breaks ties by most recent use, then by label', () => {
    const result = frequentItems(
      [
        entry({ foodId: 'a', foodName: 'Banana', day: '2026-03-20' }),
        entry({ foodId: 'b', foodName: 'Manzana', day: '2026-03-25' }),
        entry({ foodId: 'c', foodName: 'Pera', day: '2026-03-25', updatedAt: 500 }),
        entry({ foodId: 'd', foodName: 'Ananá', day: '2026-03-25', updatedAt: 500 }),
      ],
      TODAY,
    );
    expect(result.map((i) => i.label)).toEqual(['Ananá', 'Pera', 'Manzana', 'Banana']);
  });

  it('returns the top 6 by default and honors the limit option', () => {
    const entries = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => entry({ foodId: id, foodName: id }));
    expect(frequentItems(entries, TODAY)).toHaveLength(6);
    expect(frequentItems(entries, TODAY, { limit: 2 })).toHaveLength(2);
  });

  it('returns nothing for no entries', () => {
    expect(frequentItems([], TODAY)).toEqual([]);
  });
});
