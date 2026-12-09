import { TestBed } from '@angular/core/testing';
import { InvalidCompositionReportInputError, type CompositionReport } from '../composition-report.entity';
import { CompositionReportRepository } from '../composition-report.repository';
import { DeleteCompositionReportUseCase } from './delete-composition-report.use-case';
import { GetCompositionReportUseCase } from './get-composition-report.use-case';
import { ListCompositionReportsUseCase } from './list-composition-reports.use-case';
import { SaveCompositionReportUseCase, type CompositionReportInput } from './save-composition-report.use-case';

const input = (change: Partial<CompositionReportInput> = {}): CompositionReportInput => ({
  id: '2025-04-15',
  adiposeKg: 19,
  muscleKg: 40.5,
  boneKg: 8,
  residualKg: 7.9,
  skinKg: 3.9,
  sumSixSkinfoldsMm: 88,
  ...change,
});

describe('composition report use cases', () => {
  const repo = { save: jest.fn(), move: jest.fn(), get: jest.fn(), delete: jest.fn(), list: jest.fn() };
  const NOW = 1793813400000;

  beforeEach(() => {
    for (const fn of Object.values(repo)) fn.mockReset().mockResolvedValue(undefined);
    jest.spyOn(Date, 'now').mockReturnValue(NOW);
    TestBed.configureTestingModule({
      providers: [
        SaveCompositionReportUseCase,
        DeleteCompositionReportUseCase,
        GetCompositionReportUseCase,
        ListCompositionReportsUseCase,
        { provide: CompositionReportRepository, useValue: repo },
      ],
    });
  });

  afterEach(() => jest.restoreAllMocks());

  it('Save stamps the update time and saves the date', async () => {
    const saved = await TestBed.inject(SaveCompositionReportUseCase).execute(input());
    const expected: CompositionReport = { ...input(), updatedAt: NOW };
    expect(saved).toEqual(expected);
    expect(repo.save).toHaveBeenCalledWith(expected);
    expect(repo.move).not.toHaveBeenCalled();
  });

  it('Save saves nothing when the report is invalid', async () => {
    await expect(TestBed.inject(SaveCompositionReportUseCase).execute(input({ adiposeKg: 0 }))).rejects.toThrow(InvalidCompositionReportInputError);
    expect(repo.save).not.toHaveBeenCalled();
    expect(repo.move).not.toHaveBeenCalled();
  });

  it('Save rejects skinfolds that are not a number instead of storing the report without them', async () => {
    await expect(TestBed.inject(SaveCompositionReportUseCase).execute(input({ sumSixSkinfoldsMm: Number.NaN }))).rejects.toThrow(
      'Informe de composición no válido: la suma de pliegues debe ser mayor a 0 y de hasta 600 mm',
    );
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('Save moves an edited report to its new date in one repository step', async () => {
    await TestBed.inject(SaveCompositionReportUseCase).execute(input({ id: '2025-04-14' }), '2025-04-15');
    expect(repo.move).toHaveBeenCalledWith({ ...input({ id: '2025-04-14' }), updatedAt: NOW }, '2025-04-15');
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('Save keeps the date when the edited report did not move', async () => {
    await TestBed.inject(SaveCompositionReportUseCase).execute(input(), '2025-04-15');
    expect(repo.save).toHaveBeenCalledWith({ ...input(), updatedAt: NOW });
    expect(repo.move).not.toHaveBeenCalled();
  });

  it('Save does not move an invalid report', async () => {
    await expect(TestBed.inject(SaveCompositionReportUseCase).execute(input({ id: '2025-04-14', skinKg: -1 }), '2025-04-15')).rejects.toThrow(InvalidCompositionReportInputError);
    expect(repo.move).not.toHaveBeenCalled();
  });

  it('Save rejects when the repository fails', async () => {
    repo.save.mockRejectedValue(new Error('disco lleno'));
    await expect(TestBed.inject(SaveCompositionReportUseCase).execute(input())).rejects.toThrow('disco lleno');
  });

  it('Delete deletes the date', async () => {
    await TestBed.inject(DeleteCompositionReportUseCase).execute('2025-04-15');
    expect(repo.delete).toHaveBeenCalledWith('2025-04-15');
  });

  it('Get returns the report of the date or null', async () => {
    repo.get.mockResolvedValueOnce({ ...input(), updatedAt: 1 }).mockResolvedValueOnce(null);
    expect(await TestBed.inject(GetCompositionReportUseCase).execute('2025-04-15')).toEqual({ ...input(), updatedAt: 1 });
    expect(await TestBed.inject(GetCompositionReportUseCase).execute('2025-04-14')).toBeNull();
  });

  it('List returns every report, oldest first', async () => {
    repo.list.mockResolvedValue([{ ...input(), updatedAt: 1 }]);
    expect(await TestBed.inject(ListCompositionReportsUseCase).execute()).toEqual([{ ...input(), updatedAt: 1 }]);
  });
});
