import { TestBed } from '@angular/core/testing';
import { InvalidBodyEntryInputError, type BodyEntry } from '../body-entry.entity';
import { BodyEntryRepository } from '../body-entry.repository';
import { DeleteBodyEntryUseCase } from './delete-body-entry.use-case';
import { GetBodyEntryUseCase } from './get-body-entry.use-case';
import { GetLatestBodyEntryUseCase } from './get-latest-body-entry.use-case';
import { ListBodyEntriesUseCase } from './list-body-entries.use-case';
import { SaveBodyEntryUseCase, type BodyEntryInput } from './save-body-entry.use-case';

const input = (change: Partial<BodyEntryInput> = {}): BodyEntryInput => ({
  id: '2026-11-28',
  weightKg: 82.4,
  waistCm: null,
  hipCm: null,
  chestCm: null,
  armCm: null,
  thighCm: null,
  calfCm: null,
  ...change,
});

describe('body entry use cases', () => {
  const repo = { save: jest.fn(), move: jest.fn(), get: jest.fn(), latest: jest.fn(), delete: jest.fn(), listRange: jest.fn() };
  const NOW = 1793813400000;

  beforeEach(() => {
    for (const fn of Object.values(repo)) fn.mockReset().mockResolvedValue(undefined);
    jest.spyOn(Date, 'now').mockReturnValue(NOW);
    TestBed.configureTestingModule({
      providers: [
        SaveBodyEntryUseCase,
        DeleteBodyEntryUseCase,
        GetBodyEntryUseCase,
        ListBodyEntriesUseCase,
        GetLatestBodyEntryUseCase,
        { provide: BodyEntryRepository, useValue: repo },
      ],
    });
  });

  afterEach(() => jest.restoreAllMocks());

  it('SaveBodyEntry stamps the update time and saves the day', async () => {
    const saved = await TestBed.inject(SaveBodyEntryUseCase).execute(input());
    const expected: BodyEntry = { ...input(), updatedAt: NOW };
    expect(saved).toEqual(expected);
    expect(repo.save).toHaveBeenCalledWith(expected);
    expect(repo.delete).not.toHaveBeenCalled();
  });

  it('SaveBodyEntry saves nothing when the entry is invalid', async () => {
    await expect(TestBed.inject(SaveBodyEntryUseCase).execute(input({ weightKg: null }))).rejects.toThrow(InvalidBodyEntryInputError);
    expect(repo.save).not.toHaveBeenCalled();
    expect(repo.delete).not.toHaveBeenCalled();
  });

  it('SaveBodyEntry moves an edited entry to its new day in one repository step', async () => {
    await TestBed.inject(SaveBodyEntryUseCase).execute(input({ id: '2026-11-27' }), '2026-11-28');
    expect(repo.move).toHaveBeenCalledWith({ ...input({ id: '2026-11-27' }), updatedAt: NOW }, '2026-11-28');
    expect(repo.save).not.toHaveBeenCalled();
    expect(repo.delete).not.toHaveBeenCalled();
  });

  it('SaveBodyEntry keeps the day when the edited entry did not move', async () => {
    await TestBed.inject(SaveBodyEntryUseCase).execute(input(), '2026-11-28');
    expect(repo.save).toHaveBeenCalledWith({ ...input(), updatedAt: NOW });
    expect(repo.move).not.toHaveBeenCalled();
    expect(repo.delete).not.toHaveBeenCalled();
  });

  it('SaveBodyEntry rejects when the move fails', async () => {
    repo.move.mockRejectedValue(new Error('disco lleno'));
    await expect(TestBed.inject(SaveBodyEntryUseCase).execute(input({ id: '2026-11-27' }), '2026-11-28')).rejects.toThrow('disco lleno');
  });

  it('SaveBodyEntry does not move an invalid entry', async () => {
    await expect(TestBed.inject(SaveBodyEntryUseCase).execute(input({ id: '2026-11-27', weightKg: 0 }), '2026-11-28')).rejects.toThrow(InvalidBodyEntryInputError);
    expect(repo.move).not.toHaveBeenCalled();
  });

  it('DeleteBodyEntry deletes the day', async () => {
    await TestBed.inject(DeleteBodyEntryUseCase).execute('2026-11-28');
    expect(repo.delete).toHaveBeenCalledWith('2026-11-28');
  });

  it('GetBodyEntry returns the day or null', async () => {
    repo.get.mockResolvedValueOnce({ ...input(), updatedAt: 1 }).mockResolvedValueOnce(null);
    expect(await TestBed.inject(GetBodyEntryUseCase).execute('2026-11-28')).toEqual({ ...input(), updatedAt: 1 });
    expect(await TestBed.inject(GetBodyEntryUseCase).execute('2026-11-27')).toBeNull();
  });

  it('GetLatestBodyEntry returns the most recent entry or null', async () => {
    repo.latest.mockResolvedValueOnce({ ...input(), updatedAt: 1 }).mockResolvedValueOnce(null);
    expect(await TestBed.inject(GetLatestBodyEntryUseCase).execute()).toEqual({ ...input(), updatedAt: 1 });
    expect(await TestBed.inject(GetLatestBodyEntryUseCase).execute()).toBeNull();
  });

  it('ListBodyEntries returns the entries of the range', async () => {
    repo.listRange.mockResolvedValue([{ ...input(), updatedAt: 1 }]);
    expect(await TestBed.inject(ListBodyEntriesUseCase).execute('2026-11-01', '2026-11-28')).toEqual([{ ...input(), updatedAt: 1 }]);
    expect(repo.listRange).toHaveBeenCalledWith('2026-11-01', '2026-11-28');
  });
});
