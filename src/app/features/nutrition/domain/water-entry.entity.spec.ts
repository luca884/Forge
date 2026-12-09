import { InvalidWaterEntryInputError, MAX_WATER_ML, createWaterEntry, totalWaterMl, type WaterEntry } from './water-entry.entity';

const input = (change: Record<string, unknown> = {}): WaterEntry => ({ id: 'w1', day: '2026-11-28', ml: 250, createdAt: 1793813400000, ...change }) as WaterEntry;

describe('createWaterEntry', () => {
  it('builds the entry with only its known fields', () => {
    const entry = createWaterEntry({ ...input(), extra: 'x' } as WaterEntry);
    expect(entry).toEqual({ id: 'w1', day: '2026-11-28', ml: 250, createdAt: 1793813400000 });
    expect(Object.keys(entry)).toEqual(['id', 'day', 'ml', 'createdAt']);
  });

  it('accepts the largest amount', () => {
    expect(MAX_WATER_ML).toBe(2000);
    expect(createWaterEntry(input({ ml: 2000 })).ml).toBe(2000);
  });

  it.each<[string, Record<string, unknown>, string]>([
    ['no id', { id: ' ' }, 'Registro de agua no válido: falta el id'],
    ['a day that is not a date', { day: '2026-02-30' }, 'Registro de agua no válido: el día debe ser AAAA-MM-DD'],
    ['a day with another format', { day: '28/11/2026' }, 'Registro de agua no válido: el día debe ser AAAA-MM-DD'],
    ['zero ml', { ml: 0 }, 'Registro de agua no válido: los ml tienen que ser un entero mayor a 0 y de hasta 2000'],
    ['negative ml', { ml: -250 }, 'Registro de agua no válido: los ml tienen que ser un entero mayor a 0 y de hasta 2000'],
    ['fractional ml', { ml: 250.5 }, 'Registro de agua no válido: los ml tienen que ser un entero mayor a 0 y de hasta 2000'],
    ['ml over the maximum', { ml: 2001 }, 'Registro de agua no válido: los ml tienen que ser un entero mayor a 0 y de hasta 2000'],
    ['ml as text', { ml: '250' }, 'Registro de agua no válido: los ml tienen que ser un entero mayor a 0 y de hasta 2000'],
    ['a creation time that is not a number', { createdAt: NaN }, 'Registro de agua no válido: la fecha de creación no es válida'],
  ])('rejects %s', (_case, change, message) => {
    expect(() => createWaterEntry(input(change))).toThrow(new InvalidWaterEntryInputError(message.replace('Registro de agua no válido: ', '')));
    expect(() => createWaterEntry(input(change))).toThrow(message);
  });
});

describe('totalWaterMl', () => {
  it('adds the ml of the entries and is 0 for none', () => {
    expect(totalWaterMl([input(), input({ id: 'w2', ml: 500 })])).toBe(750);
    expect(totalWaterMl([])).toBe(0);
  });
});
