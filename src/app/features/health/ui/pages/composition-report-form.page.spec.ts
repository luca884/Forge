import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { UpNavigationService } from '@shell/navigation/up-navigation.service';
import { CompositionReportDateTakenError, InvalidCompositionReportInputError, type CompositionReport } from '../../domain/composition-report.entity';
import { addDays } from '../../domain/health-trend';
import { localDayId } from '../../domain/local-day';
import { DeleteCompositionReportUseCase } from '../../domain/use-cases/delete-composition-report.use-case';
import { GetCompositionReportUseCase } from '../../domain/use-cases/get-composition-report.use-case';
import { SaveCompositionReportUseCase } from '../../domain/use-cases/save-composition-report.use-case';
import { CompositionReportFormPage } from './composition-report-form.page';

const stored: CompositionReport = {
  id: '2025-01-15',
  adiposeKg: 20,
  muscleKg: 40,
  boneKg: 8,
  residualKg: 8,
  skinKg: 4,
  sumSixSkinfoldsMm: 95,
  updatedAt: 1,
};

const filled = { adiposeKg: '19', muscleKg: '40,5', boneKg: '8', residualKg: '7,9', skinKg: '3,9', sumSixSkinfoldsMm: '88' };

async function flush(fixture: ComponentFixture<CompositionReportFormPage>): Promise<void> {
  fixture.detectChanges();
  await fixture.whenStable();
  await new Promise<void>((resolve) => setTimeout(resolve));
  fixture.detectChanges();
}

/** See health.page.spec.ts: reject after a task turn so zone.js sees the page's catch first. */
function rejectLater<T>(error: Error): Promise<T> {
  return new Promise<T>((_resolve, reject) => setTimeout(() => reject(error)));
}

describe('CompositionReportFormPage', () => {
  const save = { execute: jest.fn() };
  const remove = { execute: jest.fn() };
  const get = { execute: jest.fn() };
  let routeDate: string | null;
  let navigate: jest.SpyInstance;

  async function open() {
    const fixture = TestBed.createComponent(CompositionReportFormPage);
    await flush(fixture);
    return { fixture, page: fixture.componentInstance, el: fixture.nativeElement as HTMLElement };
  }

  beforeEach(() => {
    routeDate = null;
    save.execute.mockReset().mockResolvedValue(undefined);
    remove.execute.mockReset().mockResolvedValue(undefined);
    get.execute.mockReset().mockResolvedValue(stored);
    TestBed.configureTestingModule({
      imports: [CompositionReportFormPage],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => routeDate } } } },
        { provide: SaveCompositionReportUseCase, useValue: save },
        { provide: DeleteCompositionReportUseCase, useValue: remove },
        { provide: GetCompositionReportUseCase, useValue: get },
      ],
    });
    navigate = jest.spyOn(TestBed.inject(UpNavigationService), 'up').mockResolvedValue(true);
  });

  describe('new report', () => {
    it('starts on today with every field empty', async () => {
      const { page, el } = await open();
      expect(page.form.getRawValue()).toEqual({ date: localDayId(new Date()), adiposeKg: '', muscleKg: '', boneKg: '', residualKg: '', skinKg: '', sumSixSkinfoldsMm: '' });
      expect(el.querySelector('fg-page-header h1')?.textContent?.trim()).toBe('Nuevo informe');
      for (const label of ['Fecha', 'Masa adiposa', 'Masa muscular', 'Masa ósea', 'Masa residual', 'Masa de la piel', 'Suma de 6 pliegues (opcional)']) expect(el.textContent).toContain(label);
      expect(el.textContent).toContain('Si ese día ya tiene un informe, se reemplaza.');
      expect(el.textContent).not.toContain('Borrar informe');
      expect(get.execute).not.toHaveBeenCalled();
    });

    it('saves only when asked: nothing is saved while typing', async () => {
      const { page } = await open();
      page.form.patchValue({ adiposeKg: '19' });
      expect(save.execute).not.toHaveBeenCalled();
    });

    it('saves the masses in kg and the skinfolds in mm, accepting a decimal comma, and goes back', async () => {
      const { page } = await open();
      page.form.patchValue({ date: '2025-04-15', ...filled, sumSixSkinfoldsMm: ' 87,5 ' });
      await page.onSubmit();
      expect(save.execute).toHaveBeenCalledWith(
        { id: '2025-04-15', adiposeKg: 19, muscleKg: 40.5, boneKg: 8, residualKg: 7.9, skinKg: 3.9, sumSixSkinfoldsMm: 87.5 },
        undefined,
      );
      expect(navigate).toHaveBeenCalledWith();
    });

    it('saves without the skinfolds when they are left empty', async () => {
      const { page } = await open();
      page.form.patchValue({ ...filled, sumSixSkinfoldsMm: '' });
      await page.onSubmit();
      expect(save.execute.mock.calls[0][0].sumSixSkinfoldsMm).toBeNull();
    });

    it('keeps non-numeric text in the skinfolds field so the report is rejected, instead of dropping it', async () => {
      const { page } = await open();
      page.form.patchValue({ ...filled, sumSixSkinfoldsMm: 'abc' });
      await page.onSubmit();
      expect(Number.isNaN(save.execute.mock.calls[0][0].sumSixSkinfoldsMm)).toBe(true);
    });

    it('rejects a future date without saving', async () => {
      const { page, fixture, el } = await open();
      page.form.patchValue({ ...filled, date: addDays(localDayId(new Date()), 1) });
      await page.onSubmit();
      await flush(fixture);
      expect(save.execute).not.toHaveBeenCalled();
      expect(el.querySelector('[role="alert"]')?.textContent?.trim()).toBe('La fecha no puede ser futura.');
    });

    it('asks for a date when it is empty', async () => {
      const { page } = await open();
      page.form.patchValue({ ...filled, date: '' });
      await page.onSubmit();
      expect(save.execute).not.toHaveBeenCalled();
      expect(page.formError()).toBe('Elegí una fecha.');
    });

    it('shows the entity error and stays on the page', async () => {
      save.execute.mockImplementation(() => rejectLater(new InvalidCompositionReportInputError('cada masa debe ser mayor a 0 y de hasta 300 kg')));
      const { page, fixture, el } = await open();
      await page.onSubmit();
      await flush(fixture);
      expect(Number.isNaN(save.execute.mock.calls[0][0].adiposeKg)).toBe(true);
      expect(el.querySelector('[role="alert"]')?.textContent?.trim()).toBe('Informe de composición no válido: cada masa debe ser mayor a 0 y de hasta 300 kg');
      expect(navigate).not.toHaveBeenCalled();
      expect(page.isSaving()).toBe(false);
    });
  });

  describe('editing', () => {
    beforeEach(() => (routeDate = '2025-01-15'));

    it('loads the report into the form', async () => {
      const { page, el } = await open();
      expect(get.execute).toHaveBeenCalledWith('2025-01-15');
      expect(page.form.getRawValue()).toEqual({ date: '2025-01-15', adiposeKg: '20', muscleKg: '40', boneKg: '8', residualKg: '8', skinKg: '4', sumSixSkinfoldsMm: '95' });
      expect(el.querySelector('fg-page-header h1')?.textContent?.trim()).toBe('Editar informe');
      expect(el.textContent).toContain('Borrar informe');
    });

    it('does not offer to replace a day when editing', async () => {
      const { el } = await open();
      expect(el.textContent).not.toContain('se reemplaza');
    });

    it('shows no form when the report cannot be loaded, so nothing can be saved or deleted', async () => {
      get.execute.mockImplementation(() => rejectLater(new Error('db')));
      const { el } = await open();
      expect(el.querySelector('[role="alert"]')?.textContent?.trim()).toBe('No se pudo cargar el informe.');
      expect(el.querySelector('form')).toBeNull();
      expect([...el.querySelectorAll('button')].map((b) => b.textContent?.trim())).not.toContain('Guardar');
      expect(el.textContent).not.toContain('Borrar informe');
    });

    it('shows an empty skinfolds field when the report has none', async () => {
      get.execute.mockResolvedValue({ ...stored, sumSixSkinfoldsMm: null });
      const { page } = await open();
      expect(page.form.controls.sumSixSkinfoldsMm.value).toBe('');
    });

    it('passes the original date so a changed date moves the report', async () => {
      const { page } = await open();
      page.form.patchValue({ date: '2025-01-14' });
      await page.onSubmit();
      expect(save.execute).toHaveBeenCalledWith({ id: '2025-01-14', adiposeKg: 20, muscleKg: 40, boneKg: 8, residualKg: 8, skinKg: 4, sumSixSkinfoldsMm: 95 }, '2025-01-15');
      expect(navigate).toHaveBeenCalledWith();
    });

    it('shows the rejection and stays when the new date already has a report', async () => {
      save.execute.mockImplementation(() => rejectLater(new CompositionReportDateTakenError('2025-04-15')));
      const { page, fixture, el } = await open();
      page.form.patchValue({ date: '2025-04-15' });
      await page.onSubmit();
      await flush(fixture);
      expect(el.querySelector('[role="alert"]')?.textContent?.trim()).toBe('Ya hay un informe del 15/04/2025. Editá ese o borralo primero.');
      expect(navigate).not.toHaveBeenCalled();
      expect(page.isSaving()).toBe(false);
    });

    it('asks before deleting, and cancel leaves the report untouched', async () => {
      const { fixture, el } = await open();
      const start = () => [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Borrar informe');
      start()?.click();
      await flush(fixture);
      expect(remove.execute).not.toHaveBeenCalled();
      const prompt = el.querySelector('[role="group"][aria-labelledby="delete-composition-prompt"]');
      expect(prompt?.textContent).toContain('¿Borrar este informe? No se puede deshacer.');
      [...(prompt?.querySelectorAll('button') ?? [])].find((b) => b.textContent?.trim() === 'Cancelar')?.click();
      await flush(fixture);
      expect(el.querySelector('#delete-composition-prompt')).toBeNull();
      expect(start()).toBeDefined();
      expect(remove.execute).not.toHaveBeenCalled();
      expect(navigate).not.toHaveBeenCalled();
    });

    it('deletes the report once confirmed and goes back', async () => {
      const { fixture, el } = await open();
      [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Borrar informe')?.click();
      await flush(fixture);
      [...el.querySelectorAll<HTMLButtonElement>('[role="group"] button')].find((b) => b.textContent?.trim() === 'Borrar')?.click();
      await flush(fixture);
      expect(remove.execute).toHaveBeenCalledWith('2025-01-15');
      expect(navigate).toHaveBeenCalledWith();
    });

    it('shows a delete error and stays on the page', async () => {
      remove.execute.mockImplementation(() => rejectLater(new Error('disco lleno')));
      const { page } = await open();
      await page.onDelete();
      expect(page.formError()).toBe('disco lleno');
      expect(navigate).not.toHaveBeenCalled();
    });

    it('says so when the day has no report', async () => {
      get.execute.mockResolvedValue(null);
      const { el } = await open();
      expect(el.textContent).toContain('No hay un informe para ese día.');
      expect(el.querySelector('form')).toBeNull();
      expect(el.textContent).not.toContain('Borrar informe');
    });
  });

  it('goes back to Salud from the header', async () => {
    const { page } = await open();
    page.back();
    expect(navigate).toHaveBeenCalledWith();
  });
});
