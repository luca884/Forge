import { createCompositionReport, InvalidCompositionReportInputError, type CompositionReport } from './composition-report.entity';

const report = (change: Partial<Record<keyof CompositionReport, unknown>> = {}): CompositionReport =>
  ({
    id: '2025-04-15',
    adiposeKg: 19,
    muscleKg: 40.5,
    boneKg: 8,
    residualKg: 7.9,
    skinKg: 3.9,
    sumSixSkinfoldsMm: 88,
    updatedAt: 1793813400000,
    ...change,
  }) as CompositionReport;

describe('createCompositionReport', () => {
  it('returns the report with the five masses and the skinfolds sum', () => {
    expect(createCompositionReport(report())).toEqual(report());
  });

  it('accepts a report without the skinfolds sum', () => {
    expect(createCompositionReport(report({ sumSixSkinfoldsMm: null }))).toEqual(report({ sumSixSkinfoldsMm: null }));
  });

  it('accepts the upper bounds', () => {
    expect(() => createCompositionReport(report({ adiposeKg: 300, skinKg: 300, sumSixSkinfoldsMm: 600 }))).not.toThrow();
  });

  it('keeps only the known fields of the input', () => {
    const created = createCompositionReport({ ...report(), extra: 'x' } as CompositionReport);
    expect(Object.keys(created).sort()).toEqual(Object.keys(report()).sort());
  });

  it.each<[string, Partial<Record<keyof CompositionReport, unknown>>, string]>([
    ['a date that is not a day', { id: '2026-3-11' }, 'la fecha debe ser un día AAAA-MM-DD'],
    ['an impossible calendar day', { id: '2026-02-30' }, 'la fecha debe ser un día AAAA-MM-DD'],
    ['a non-numeric update time', { updatedAt: 'hoy' }, 'la fecha de actualización no es válida'],
    ['zero adipose mass', { adiposeKg: 0 }, 'cada masa debe ser mayor a 0 y de hasta 300 kg'],
    ['a negative muscle mass', { muscleKg: -1 }, 'cada masa debe ser mayor a 0 y de hasta 300 kg'],
    ['a bone mass as text', { boneKg: '8' }, 'cada masa debe ser mayor a 0 y de hasta 300 kg'],
    ['a missing residual mass', { residualKg: undefined }, 'cada masa debe ser mayor a 0 y de hasta 300 kg'],
    ['a null skin mass', { skinKg: null }, 'cada masa debe ser mayor a 0 y de hasta 300 kg'],
    ['a mass above 300 kg', { adiposeKg: 300.01 }, 'cada masa debe ser mayor a 0 y de hasta 300 kg'],
    ['a non-finite mass', { muscleKg: Infinity }, 'cada masa debe ser mayor a 0 y de hasta 300 kg'],
    ['a skinfolds sum at zero', { sumSixSkinfoldsMm: 0 }, 'la suma de pliegues debe ser mayor a 0 y de hasta 600 mm'],
    ['a skinfolds sum above 600 mm', { sumSixSkinfoldsMm: 600.01 }, 'la suma de pliegues debe ser mayor a 0 y de hasta 600 mm'],
    ['a skinfolds sum that is not a number', { sumSixSkinfoldsMm: Number.NaN }, 'la suma de pliegues debe ser mayor a 0 y de hasta 600 mm'],
    ['a missing skinfolds sum', { sumSixSkinfoldsMm: undefined }, 'la suma de pliegues debe ser mayor a 0 y de hasta 600 mm'],
  ])('rejects %s', (_case, change, reason) => {
    const attempt = () => createCompositionReport(report(change));
    expect(attempt).toThrow(InvalidCompositionReportInputError);
    expect(attempt).toThrow(`Informe de composición no válido: ${reason}`);
  });
});
