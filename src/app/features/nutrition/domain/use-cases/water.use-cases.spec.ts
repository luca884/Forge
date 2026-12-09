import { TestBed } from '@angular/core/testing';
import { InvalidWaterEntryInputError, type WaterEntry } from '../water-entry.entity';
import { WaterEntryRepository } from '../water-entry.repository';
import { AddWaterEntryUseCase } from './add-water-entry.use-case';
import { DeleteWaterEntryUseCase } from './delete-water-entry.use-case';
import { ListWaterEntriesUseCase } from './list-water-entries.use-case';

jest.mock('@core/shared/utils/uuid', () => ({ generateUUID: () => 'new-id' }));

const NOW = 1793813400000;
const entry = (change: Partial<WaterEntry> = {}): WaterEntry => ({ id: 'w1', day: '2026-11-28', ml: 250, createdAt: 5, ...change });

describe('water use cases', () => {
  const repo = { save: jest.fn(), delete: jest.fn(), listByDay: jest.fn() };

  beforeEach(() => {
    for (const fn of Object.values(repo)) fn.mockReset().mockResolvedValue(undefined);
    jest.spyOn(Date, 'now').mockReturnValue(NOW);
    TestBed.configureTestingModule({
      providers: [AddWaterEntryUseCase, DeleteWaterEntryUseCase, ListWaterEntriesUseCase, { provide: WaterEntryRepository, useValue: repo }],
    });
  });

  it('adds an entry with a new id and the current time', async () => {
    const saved = await TestBed.inject(AddWaterEntryUseCase).execute({ day: '2026-11-28', ml: 250 });
    expect(saved).toEqual({ id: 'new-id', day: '2026-11-28', ml: 250, createdAt: NOW });
    expect(repo.save).toHaveBeenCalledWith(saved);
  });

  it('rejects an invalid entry and writes nothing', async () => {
    const run = TestBed.inject(AddWaterEntryUseCase).execute({ day: '2026-11-28', ml: 0 });
    await expect(run).rejects.toBeInstanceOf(InvalidWaterEntryInputError);
    await expect(run).rejects.toThrow('Registro de agua no válido: los ml tienen que ser un entero mayor a 0 y de hasta 2000');
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('deletes by id', async () => {
    await TestBed.inject(DeleteWaterEntryUseCase).execute('w1');
    expect(repo.delete).toHaveBeenCalledWith('w1');
  });

  it('lists the entries of one day and their total', async () => {
    repo.listByDay.mockResolvedValue([entry(), entry({ id: 'w2', ml: 500 })]);
    const result = await TestBed.inject(ListWaterEntriesUseCase).execute('2026-11-28');
    expect(repo.listByDay).toHaveBeenCalledWith('2026-11-28');
    expect(result).toEqual({ entries: [entry(), entry({ id: 'w2', ml: 500 })], totalMl: 750 });
  });

  it('a day with no entries totals 0', async () => {
    repo.listByDay.mockResolvedValue([]);
    expect(await TestBed.inject(ListWaterEntriesUseCase).execute('2026-11-29')).toEqual({ entries: [], totalMl: 0 });
  });
});
