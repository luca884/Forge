import { UpNavigationService } from '@shell/navigation/up-navigation.service';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { UserPreferencesService } from '@core/profile/user-preferences.service';
import { InvalidBodyEntryInputError, type BodyEntry } from '../../domain/body-entry.entity';
import { addDays } from '../../domain/health-trend';
import { localDayId } from '../../domain/local-day';
import { DeleteBodyEntryUseCase } from '../../domain/use-cases/delete-body-entry.use-case';
import { GetBodyEntryUseCase } from '../../domain/use-cases/get-body-entry.use-case';
import { SaveBodyEntryUseCase } from '../../domain/use-cases/save-body-entry.use-case';
import { BodyEntryFormPage } from './body-entry-form.page';

const stored: BodyEntry = {
  id: '2026-11-20',
  weightKg: 82.4,
  waistCm: 84,
  hipCm: null,
  chestCm: null,
  armCm: null,
  thighCm: null,
  calfCm: 38.5,
  updatedAt: 1,
};

const empty = { weightKg: null, waistCm: null, hipCm: null, chestCm: null, armCm: null, thighCm: null, calfCm: null };

async function flush(fixture: ComponentFixture<BodyEntryFormPage>): Promise<void> {
  fixture.detectChanges();
  await fixture.whenStable();
  await new Promise<void>((resolve) => setTimeout(resolve));
  fixture.detectChanges();
}

/** See health.page.spec.ts: reject after a task turn so zone.js sees the page's catch first. */
function rejectLater<T>(error: Error): Promise<T> {
  return new Promise<T>((_resolve, reject) => setTimeout(() => reject(error)));
}

describe('BodyEntryFormPage', () => {
  const save = { execute: jest.fn() };
  const remove = { execute: jest.fn() };
  const get = { execute: jest.fn() };
  const prefs = { unit: signal<'kg' | 'lb'>('kg'), loadOnce: jest.fn() };
  let routeId: string | null;
  let navigate: jest.SpyInstance;

  async function open(): Promise<{ fixture: ComponentFixture<BodyEntryFormPage>; page: BodyEntryFormPage; el: HTMLElement }> {
    const fixture = TestBed.createComponent(BodyEntryFormPage);
    await flush(fixture);
    return { fixture, page: fixture.componentInstance, el: fixture.nativeElement as HTMLElement };
  }

  beforeEach(() => {
    routeId = null;
    prefs.unit.set('kg');
    prefs.loadOnce.mockReset().mockResolvedValue(undefined);
    save.execute.mockReset().mockResolvedValue(undefined);
    remove.execute.mockReset().mockResolvedValue(undefined);
    get.execute.mockReset().mockResolvedValue(stored);
    TestBed.configureTestingModule({
      imports: [BodyEntryFormPage],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => routeId } } } },
        { provide: UserPreferencesService, useValue: prefs },
        { provide: SaveBodyEntryUseCase, useValue: save },
        { provide: DeleteBodyEntryUseCase, useValue: remove },
        { provide: GetBodyEntryUseCase, useValue: get },
      ],
    });
    navigate = jest.spyOn(TestBed.inject(UpNavigationService), 'up').mockResolvedValue(true);
  });

  describe('new entry', () => {
    it('starts on today with every field empty and the profile unit', async () => {
      const { page, el } = await open();
      expect(page.form.getRawValue()).toEqual({ date: localDayId(new Date()), weight: '', waist: '', hip: '', chest: '', arm: '', thigh: '', calf: '' });
      expect(el.textContent).toContain('Nuevo registro');
      for (const label of ['Fecha', 'Peso', 'Cintura', 'Cadera', 'Pecho', 'Brazo', 'Muslo', 'Gemelo']) expect(el.textContent).toContain(label);
      expect(el.textContent).toContain('Si ese día ya tiene un registro, se reemplaza.');
      expect(el.textContent).toContain('kg');
      expect(el.textContent).not.toContain('Borrar registro');
      expect(get.execute).not.toHaveBeenCalled();
    });

    it('saves the weight in kg and the measurements in cm, accepting a decimal comma, and goes back', async () => {
      const { page } = await open();
      page.form.patchValue({ weight: '82,4', waist: '84', calf: ' 38.5 ' });
      await page.onSubmit();
      expect(save.execute).toHaveBeenCalledWith({ ...empty, id: localDayId(new Date()), weightKg: 82.4, waistCm: 84, calfCm: 38.5 }, undefined);
      expect(navigate).toHaveBeenCalledWith();
    });

    it('converts a weight typed in lb to kg', async () => {
      prefs.unit.set('lb');
      const { page, el } = await open();
      expect(el.textContent).toContain('lb');
      page.form.patchValue({ weight: '181.7' });
      await page.onSubmit();
      expect(save.execute.mock.calls[0][0].weightKg).toBeCloseTo(181.7 / 2.20462, 10);
    });

    it('rejects a future date without saving', async () => {
      const { page, fixture, el } = await open();
      page.form.patchValue({ date: addDays(localDayId(new Date()), 1), weight: '80' });
      await page.onSubmit();
      await flush(fixture);
      expect(save.execute).not.toHaveBeenCalled();
      expect(el.querySelector('[role="alert"]')?.textContent?.trim()).toBe('La fecha no puede ser futura.');
    });

    it('asks for a date when it is empty', async () => {
      const { page } = await open();
      page.form.patchValue({ date: '', weight: '80' });
      await page.onSubmit();
      expect(save.execute).not.toHaveBeenCalled();
      expect(page.formError()).toBe('Elegí una fecha.');
    });

    it('shows the entity error and stays on the page', async () => {
      save.execute.mockImplementation(() => rejectLater(new InvalidBodyEntryInputError('cargá el peso o al menos una medida')));
      const { page, fixture, el } = await open();
      await page.onSubmit();
      await flush(fixture);
      expect(el.querySelector('[role="alert"]')?.textContent?.trim()).toBe('Registro corporal no válido: cargá el peso o al menos una medida');
      expect(navigate).not.toHaveBeenCalled();
      expect(page.isSaving()).toBe(false);
    });

    it('passes a non-numeric value on so the entity rejects it', async () => {
      const { page } = await open();
      page.form.patchValue({ waist: 'abc' });
      await page.onSubmit();
      expect(Number.isNaN(save.execute.mock.calls[0][0].waistCm)).toBe(true);
    });
  });

  describe('editing', () => {
    beforeEach(() => (routeId = '2026-11-20'));

    it('loads the day into the form', async () => {
      const { page, el } = await open();
      expect(get.execute).toHaveBeenCalledWith('2026-11-20');
      expect(page.form.getRawValue()).toEqual({ date: '2026-11-20', weight: '82.4', waist: '84', hip: '', chest: '', arm: '', thigh: '', calf: '38.5' });
      expect(el.textContent).toContain('Editar registro');
      expect(el.textContent).toContain('Borrar registro');
    });

    it('moves the entry when the date changes', async () => {
      const { page } = await open();
      page.form.patchValue({ date: '2026-11-21' });
      await page.onSubmit();
      expect(save.execute).toHaveBeenCalledWith({ ...empty, id: '2026-11-21', weightKg: 82.4, waistCm: 84, calfCm: 38.5 }, '2026-11-20');
      expect(navigate).toHaveBeenCalledWith();
    });

    it('shows the weight in lb with one decimal and keeps the exact kg when it is not touched', async () => {
      prefs.unit.set('lb');
      const { page } = await open();
      expect(page.form.controls.weight.value).toBe('181.7');
      await page.onSubmit();
      expect(save.execute.mock.calls[0][0].weightKg).toBe(82.4);
    });

    it('uses the new lb value when the weight changes', async () => {
      prefs.unit.set('lb');
      const { page } = await open();
      page.form.patchValue({ weight: '180' });
      await page.onSubmit();
      expect(save.execute.mock.calls[0][0].weightKg).toBeCloseTo(180 / 2.20462, 10);
    });

    it('asks before deleting, and cancel leaves the record untouched', async () => {
      const { fixture, el } = await open();
      const start = () => [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Borrar registro');
      start()?.click();
      await flush(fixture);
      expect(remove.execute).not.toHaveBeenCalled();
      expect(navigate).not.toHaveBeenCalled();
      const prompt = el.querySelector('[role="group"][aria-labelledby="delete-body-prompt"]');
      expect(prompt?.textContent).toContain('¿Borrar este registro? No se puede deshacer.');
      [...(prompt?.querySelectorAll('button') ?? [])].find((b) => b.textContent?.trim() === 'Cancelar')?.click();
      await flush(fixture);
      expect(el.querySelector('#delete-body-prompt')).toBeNull();
      expect(start()).toBeDefined();
      expect(remove.execute).not.toHaveBeenCalled();
      expect(navigate).not.toHaveBeenCalled();
    });

    it('deletes the day and goes back', async () => {
      const { page } = await open();
      await page.onDelete();
      expect(remove.execute).toHaveBeenCalledWith('2026-11-20');
      expect(navigate).toHaveBeenCalledWith();
    });

    it('shows a delete error and stays on the page', async () => {
      remove.execute.mockImplementation(() => rejectLater(new Error('disco lleno')));
      const { page } = await open();
      await page.onDelete();
      expect(page.formError()).toBe('disco lleno');
      expect(navigate).not.toHaveBeenCalled();
    });

    it('says so when the day has no entry', async () => {
      get.execute.mockResolvedValue(null);
      const { el } = await open();
      expect(el.textContent).toContain('No hay un registro para ese día.');
      expect(el.querySelector('form')).toBeNull();
      expect(el.textContent).not.toContain('Borrar registro');
    });
  });

  it('goes back to Salud from the header', async () => {
    const { page } = await open();
    page.back();
    expect(navigate).toHaveBeenCalledWith();
  });
});
