import { BODY_MEASUREMENTS, InvalidBodyEntryInputError, createBodyEntry, type BodyEntry } from './body-entry.entity';

const entry = (change: Partial<BodyEntry> = {}): BodyEntry => ({
  id: '2026-11-28',
  weightKg: 82.4,
  waistCm: null,
  hipCm: null,
  chestCm: null,
  armCm: null,
  thighCm: null,
  calfCm: null,
  updatedAt: 1793813400000,
  ...change,
});

describe('createBodyEntry', () => {
  it('accepts a day with only the weight', () => {
    expect(createBodyEntry(entry())).toEqual(entry());
  });

  it('accepts a day with only tape measurements and no weight', () => {
    const measured = entry({ weightKg: null, waistCm: 84.5, hipCm: 98, chestCm: 104, armCm: 36.5, thighCm: 58, calfCm: 38 });
    expect(createBodyEntry(measured)).toEqual(measured);
  });

  it('lists the six tape measurements in display order', () => {
    expect(BODY_MEASUREMENTS).toEqual(['waistCm', 'hipCm', 'chestCm', 'armCm', 'thighCm', 'calfCm']);
  });

  it('rejects a day with nothing recorded', () => {
    expect(() => createBodyEntry(entry({ weightKg: null }))).toThrow(
      new InvalidBodyEntryInputError('cargá el peso o al menos una medida'),
    );
  });

  it.each(['2026-11-31', '28/11/2026', '', '2026-1-01'])('rejects the day id %p', (id) => {
    expect(() => createBodyEntry(entry({ id }))).toThrow(new InvalidBodyEntryInputError('el id debe ser un día AAAA-MM-DD'));
  });

  it.each([0, -1, 500.1, Number.NaN, Number.POSITIVE_INFINITY])('rejects the weight %p', (weightKg) => {
    expect(() => createBodyEntry(entry({ weightKg }))).toThrow(
      new InvalidBodyEntryInputError('el peso debe ser mayor a 0 y de hasta 500 kg'),
    );
  });

  it('accepts the weight limits', () => {
    expect(createBodyEntry(entry({ weightKg: 500 })).weightKg).toBe(500);
    expect(createBodyEntry(entry({ weightKg: 0.1 })).weightKg).toBe(0.1);
  });

  it.each(BODY_MEASUREMENTS)('rejects %s out of range', (field) => {
    for (const value of [0, -2, 300.5, Number.NaN]) {
      expect(() => createBodyEntry(entry({ [field]: value }))).toThrow(
        new InvalidBodyEntryInputError('cada medida debe ser mayor a 0 y de hasta 300 cm'),
      );
    }
  });

  it('accepts a measurement of 300 cm', () => {
    expect(createBodyEntry(entry({ hipCm: 300 })).hipCm).toBe(300);
  });

  it('rejects an invalid update time', () => {
    expect(() => createBodyEntry(entry({ updatedAt: Number.NaN }))).toThrow(
      new InvalidBodyEntryInputError('la fecha de actualización no es válida'),
    );
  });

  it('keeps only the entry fields, dropping any extra property', () => {
    const withExtra = { ...entry(), note: 'de más' } as BodyEntry;
    expect(createBodyEntry(withExtra)).toEqual(entry());
    expect(Object.keys(createBodyEntry(withExtra))).not.toContain('note');
  });

  it('reports errors with a user-facing message', () => {
    expect(() => createBodyEntry(entry({ weightKg: null }))).toThrow('Registro corporal no válido: cargá el peso o al menos una medida');
  });
});
