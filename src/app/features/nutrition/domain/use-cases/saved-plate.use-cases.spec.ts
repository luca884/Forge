import { TestBed } from '@angular/core/testing';
import { DuplicateSavedPlateError, InvalidSavedPlateInputError, type SavedPlate } from '../saved-plate.entity';
import { SavedPlateRepository } from '../saved-plate.repository';
import { DeleteSavedPlateUseCase } from './delete-saved-plate.use-case';
import { GetSavedPlateUseCase } from './get-saved-plate.use-case';
import { ListSavedPlatesUseCase } from './list-saved-plates.use-case';
import { SaveSavedPlateUseCase } from './save-saved-plate.use-case';

jest.mock('@core/shared/utils/uuid', () => ({ generateUUID: () => 'new-id' }));

const NOW = 1793813400000;
const plate = (change: Partial<SavedPlate> = {}): SavedPlate => ({
  id: 'p1',
  name: 'Fideos con pollo',
  nameKey: 'fideos con pollo',
  items: [{ foodId: 'f1', grams: 150 }],
  updatedAt: 5,
  ...change,
});
const items = [{ foodId: 'f1', grams: 150 }, { foodId: 'f2', grams: 120 }];

describe('saved plate use cases', () => {
  const repo = { save: jest.fn(), get: jest.fn(), findByNameKey: jest.fn(), list: jest.fn(), delete: jest.fn() };

  beforeEach(() => {
    for (const fn of Object.values(repo)) fn.mockReset().mockResolvedValue(undefined);
    repo.save.mockImplementation(async (written) => written);
    repo.findByNameKey.mockResolvedValue(null);
    repo.get.mockResolvedValue(null);
    jest.spyOn(Date, 'now').mockReturnValue(NOW);
    TestBed.configureTestingModule({
      providers: [
        SaveSavedPlateUseCase,
        ListSavedPlatesUseCase,
        GetSavedPlateUseCase,
        DeleteSavedPlateUseCase,
        { provide: SavedPlateRepository, useValue: repo },
      ],
    });
  });

  describe('SaveSavedPlateUseCase', () => {
    it('creates a plate with a new id and the current time', async () => {
      const saved = await TestBed.inject(SaveSavedPlateUseCase).execute({ name: ' Fideos  con pollo', items });
      expect(saved).toEqual({ id: 'new-id', name: 'Fideos con pollo', nameKey: 'fideos con pollo', items, updatedAt: NOW });
      expect(repo.save).toHaveBeenCalledWith(saved);
      expect(repo.findByNameKey).toHaveBeenCalledWith('fideos con pollo');
    });

    it('edits a plate keeping its id, and may keep its own name', async () => {
      repo.findByNameKey.mockResolvedValue(plate());
      const saved = await TestBed.inject(SaveSavedPlateUseCase).execute({ id: 'p1', name: 'FIDEOS con pollo', items });
      expect(saved).toEqual({ id: 'p1', name: 'FIDEOS con pollo', nameKey: 'fideos con pollo', items, updatedAt: NOW });
      expect(repo.save).toHaveBeenCalledWith(saved);
    });

    it('refuses a name another plate already has and writes nothing', async () => {
      repo.findByNameKey.mockResolvedValue(plate({ id: 'other' }));
      const run = TestBed.inject(SaveSavedPlateUseCase).execute({ id: 'p1', name: 'fideos CON pollo', items });
      await expect(run).rejects.toThrow(new DuplicateSavedPlateError());
      await expect(run).rejects.toThrow('Ya tenés un plato con ese nombre.');
      expect(repo.save).not.toHaveBeenCalled();
    });

    it('refuses a new plate whose name is taken', async () => {
      repo.findByNameKey.mockResolvedValue(plate());
      await expect(TestBed.inject(SaveSavedPlateUseCase).execute({ name: 'Fideos con pollo', items })).rejects.toBeInstanceOf(DuplicateSavedPlateError);
      expect(repo.save).not.toHaveBeenCalled();
    });

    it('rejects an invalid plate before looking anything up or writing', async () => {
      const run = TestBed.inject(SaveSavedPlateUseCase).execute({ name: 'Plato', items: [] });
      await expect(run).rejects.toThrow(new InvalidSavedPlateInputError('agregá al menos un alimento'));
      expect(repo.findByNameKey).not.toHaveBeenCalled();
      expect(repo.save).not.toHaveBeenCalled();
    });
  });

  it('lists the plates, gets one by id (or null) and deletes by id', async () => {
    repo.list.mockResolvedValue([plate()]);
    expect(await TestBed.inject(ListSavedPlatesUseCase).execute()).toEqual([plate()]);
    repo.get.mockResolvedValueOnce(plate()).mockResolvedValueOnce(null);
    expect(await TestBed.inject(GetSavedPlateUseCase).execute('p1')).toEqual(plate());
    expect(await TestBed.inject(GetSavedPlateUseCase).execute('nope')).toBeNull();
    await TestBed.inject(DeleteSavedPlateUseCase).execute('p1');
    expect(repo.delete).toHaveBeenCalledWith('p1');
  });
});
