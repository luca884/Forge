import { UpNavigationService } from '@shell/navigation/up-navigation.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { HealthDay } from '../../domain/health-day.entity';
import { HealthDayRepository } from '../../domain/health-day.repository';
import { HealthSource } from '../../domain/health-source';
import { localDayId } from '../../domain/local-day';
import { addDays } from '../../domain/health-trend';
import { GetHealthTrendUseCase } from '../../domain/use-cases/get-health-trend.use-case';
import { GetHealthDayUseCase } from '../../domain/use-cases/get-health-day.use-case';
import { SaveHealthDaysUseCase } from '../../domain/use-cases/save-health-days.use-case';
import { SyncHealthUseCase, type SyncHealthResult } from '../../domain/use-cases/sync-health.use-case';
import { HealthPage } from './health.page';
import { formatDayShort } from '../format/body-format';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { UserPreferencesService } from '@core/profile/user-preferences.service';
import { ListMealEntriesUseCase } from '@features/nutrition/domain/use-cases/list-meal-entries.use-case';
import { GetLatestBodyEntryUseCase } from '../../domain/use-cases/get-latest-body-entry.use-case';
import { ListBodyEntriesUseCase } from '../../domain/use-cases/list-body-entries.use-case';
import { ListCompositionReportsUseCase } from '../../domain/use-cases/list-composition-reports.use-case';

const today: Omit<HealthDay, 'id'> = {
  steps: 8123,
  distanceMeters: 6100,
  caloriesKcal: 2210,
  heartRate: { avg: 72, min: 51, max: 130, samples: 96 },
  oxygenSaturation: { avg: 97, min: 94, max: 99, samples: 12 },
  syncedAt: 1,
};

async function flush(fixture: ComponentFixture<HealthPage>): Promise<void> {
  fixture.detectChanges();
  await fixture.whenStable();
  await new Promise<void>((resolve) => setTimeout(resolve));
  fixture.detectChanges();
}

/**
 * A rejected jest mock created in the same turn surfaces as an uncaught error under zone.js before
 * the page's catch runs (see profile.page.spec.ts). Rejecting after a task turn attaches the handler first.
 */
function rejectLater<T>(error: Error): Promise<T> {
  return new Promise<T>((_resolve, reject) => setTimeout(() => reject(error)));
}

describe('HealthPage', () => {
  const repo = { saveMany: jest.fn(), listRange: jest.fn() };
  const source = { isAvailable: jest.fn(), requestAccess: jest.fn(), read: jest.fn() };
  const sync = { execute: jest.fn() };
  const bodyList = { execute: jest.fn() };
  let stored: Omit<HealthDay, 'id'> | null;

  async function open(): Promise<{ fixture: ComponentFixture<HealthPage>; el: HTMLElement }> {
    const fixture = TestBed.createComponent(HealthPage);
    await flush(fixture);
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }
  const button = (el: HTMLElement) => Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes('Sincronizar'));

  beforeEach(() => {
    stored = today;
    repo.listRange.mockReset().mockImplementation(async (from: string) => (stored ? [{ id: from, ...stored }] : []));
    source.isAvailable.mockReset().mockResolvedValue(true);
    sync.execute.mockReset().mockResolvedValue({ status: 'synced', days: 3, metrics: ['steps'] } satisfies SyncHealthResult);
    TestBed.configureTestingModule({
      providers: [
        GetHealthDayUseCase,
        GetHealthTrendUseCase,
        SaveHealthDaysUseCase,
        { provide: SyncHealthUseCase, useValue: sync },
        { provide: HealthDayRepository, useValue: repo },
        { provide: HealthSource, useValue: source },
        provideRouter([]),
        { provide: UserPreferencesService, useValue: { unit: signal('kg'), loadOnce: () => Promise.resolve() } },
        { provide: GetLatestBodyEntryUseCase, useValue: { execute: () => Promise.resolve(null) } },
        { provide: ListBodyEntriesUseCase, useValue: bodyList },
        { provide: ListCompositionReportsUseCase, useValue: { execute: () => Promise.resolve([]) } },
        { provide: ListMealEntriesUseCase, useValue: { execute: () => Promise.resolve([]) } },
      ],
    });
    bodyList.execute.mockReset().mockResolvedValue([]);
  });

  it('has a «Volver» back button in the header that navigates to Inicio', async () => {
    const navigate = jest.spyOn(TestBed.inject(UpNavigationService), 'up').mockResolvedValue(true);
    const { el } = await open();
    const back = el.querySelector<HTMLButtonElement>('fg-page-header button[aria-label="Volver"]');
    expect(back).not.toBeNull();
    expect(back?.querySelector('fg-icon svg')).not.toBeNull();
    expect(el.querySelectorAll('button[aria-label="Volver"]')).toHaveLength(1);
    expect(el.querySelector('fg-page-header h1')?.textContent?.trim()).toBe('Salud');
    expect(navigate).not.toHaveBeenCalled();
    back!.click();
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith();
  });

  it('shows Comidas immediately between the Hoy card and Tendencia', async () => {
    const { el } = await open();
    const meals = el.querySelector('fg-nutrition-section');
    expect(meals?.querySelector('h2')?.textContent).toBe('Comidas');
    expect(meals?.previousElementSibling?.querySelector('h2')?.textContent).toBe('Hoy');
    expect(meals?.nextElementSibling?.querySelector('h2')?.textContent).toBe('Tendencia');
  });

  it('shows the Cuerpo section, following the trend period', async () => {
    const { fixture, el } = await open();
    const todayId = localDayId(new Date());
    expect(el.querySelector('fg-body-section')?.textContent).toContain('Cuerpo');
    expect(bodyList.execute).toHaveBeenLastCalledWith(addDays(todayId, -6), todayId);
    Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.trim() === '30 días')?.click();
    await flush(fixture);
    expect(bodyList.execute).toHaveBeenLastCalledWith(addDays(todayId, -29), todayId);
  });

  it('shows the Composición section right after Cuerpo', async () => {
    const { el } = await open();
    const composition = el.querySelector('fg-composition-section');
    expect(composition?.querySelector('h2')?.textContent).toBe('Composición');
    expect(composition?.previousElementSibling?.localName).toBe('fg-body-section');
  });

  it("shows today's stored values", async () => {
    const { el } = await open();
    const todayId = localDayId(new Date());
    expect(repo.listRange).toHaveBeenCalledWith(todayId, todayId);
    const text = el.textContent ?? '';
    expect(text).toContain('Salud');
    expect(text).toContain('8.123');
    expect(text).toContain('6,1 km');
    expect(text).toContain('2.210 kcal');
    expect(text).toContain('72 lpm');
    expect(text).toContain('51–130 lpm');
    expect(text).toContain('97 %');
  });

  it('shows dashes and a hint when there is nothing stored for today', async () => {
    stored = null;
    const { el } = await open();
    expect(el.textContent).toContain('Todavía no hay datos de hoy');
    expect(el.querySelectorAll('dd')[0]?.textContent?.trim()).toBe('—');
  });

  it('shows an error when the stored data cannot be read', async () => {
    repo.listRange.mockImplementation(() => rejectLater(new Error('db')));
    const { el } = await open();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('No se pudieron cargar los datos de salud.');
  });

  it('on the web, or without Health Connect, explains it and offers no sync button', async () => {
    source.isAvailable.mockResolvedValue(false);
    const { el } = await open();
    expect(button(el)).toBeUndefined();
    expect(el.textContent).toContain('solo funciona en la app de Android con Health Connect');
    expect(el.textContent).toContain('8.123');
  });

  it('syncs 7 days when today already has data, then reloads and reports', async () => {
    const { fixture, el } = await open();
    stored = { ...today, steps: 9000 };
    button(el)?.click();
    await flush(fixture);
    expect(sync.execute).toHaveBeenCalledWith({ now: expect.any(Date), days: 7 });
    expect(el.textContent).toContain('9.000');
    expect(el.querySelector('[role="status"]')?.textContent?.trim()).toBe('Sincronizado: Pasos en 3 días de los últimos 7.');
  });

  it('syncs 30 days the first time, when today has no data', async () => {
    stored = null;
    sync.execute.mockResolvedValue({ status: 'synced', days: 12, metrics: ['steps', 'heartRate', 'oxygenSaturation'] });
    const { fixture, el } = await open();
    button(el)?.click();
    await flush(fixture);
    expect(sync.execute).toHaveBeenCalledWith({ now: expect.any(Date), days: 30 });
    expect(el.querySelector('[role="status"]')?.textContent?.trim())
      .toBe('Sincronizado: Pasos, frecuencia cardíaca y saturación en 12 días de los últimos 30.');
  });

  it.each<[string, SyncHealthResult, string]>([
    ['unavailable', { status: 'unavailable' }, 'Health Connect no está disponible en este dispositivo.'],
    ['denied', { status: 'denied' }, 'No diste permiso para leer Health Connect.'],
    ['an empty window', { status: 'synced', days: 0, metrics: [] }, 'No hay datos nuevos en Health Connect.'],
    ['only distance', { status: 'synced', days: 1, metrics: ['distance'] }, 'Sincronizado: Distancia en 1 día de los últimos 7.'],
  ])('reports %s', async (_case, result, message) => {
    sync.execute.mockResolvedValue(result);
    const { fixture, el } = await open();
    button(el)?.click();
    await flush(fixture);
    expect(el.textContent).toContain(message);
  });

  it('reports the sync before the reload finishes', async () => {
    const { fixture, el } = await open();
    repo.listRange.mockReturnValue(new Promise(() => undefined));
    button(el)?.click();
    await flush(fixture);
    expect(el.querySelector('[role="status"]')?.textContent?.trim()).toBe('Sincronizado: Pasos en 3 días de los últimos 7.');
    expect(el.querySelector('[role="alert"]')).toBeNull();
  });

  it('reports a failed sync without losing the stored data', async () => {
    sync.execute.mockImplementation(() => rejectLater(new Error('boom')));
    const { fixture, el } = await open();
    button(el)?.click();
    await flush(fixture);
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('No se pudo sincronizar. Probá de nuevo.');
    expect(el.textContent).toContain('8.123');
  });

  it('disables the button while a sync is running', async () => {
    let finish: (r: SyncHealthResult) => void = () => undefined;
    sync.execute.mockReturnValue(new Promise<SyncHealthResult>((resolve) => (finish = resolve)));
    const { fixture, el } = await open();
    button(el)?.click();
    fixture.detectChanges();
    expect(button(el)?.disabled).toBe(true);
    finish({ status: 'synced', days: 0, metrics: [] });
    await flush(fixture);
    expect(button(el)?.disabled).toBe(false);
  });

  describe('Tendencia', () => {
    const todayId = () => localDayId(new Date());
    const charts = (el: HTMLElement) => Array.from(el.querySelectorAll('svg[role="img"]'));
    const range = (el: HTMLElement, label: string) =>
      Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.trim() === label);

    it('shows the last 7 days by default, with an average and one chart per metric', async () => {
      const { el } = await open();
      expect(repo.listRange).toHaveBeenCalledWith(addDays(todayId(), -6), todayId());
      const text = el.textContent ?? '';
      expect(text).toContain('Tendencia');
      expect(text).toContain('Promedio: 8.123 pasos por día');
      expect(text).toContain('Promedio: 72 lpm');
      expect(text).toContain('Promedio: 97 %');
      expect(charts(el).map((c) => c.getAttribute('aria-label'))).toEqual([
        'Pasos por día, últimos 7 días',
        'Frecuencia cardíaca promedio por día, últimos 7 días',
        'Saturación de oxígeno promedio por día, últimos 7 días',
      ]);
      expect(range(el, '7 días')?.getAttribute('aria-pressed')).toBe('true');
      expect(range(el, '30 días')?.getAttribute('aria-pressed')).toBe('false');
    });

    it('shows the dates of the period and the value range of each metric with its unit', async () => {
      const { fixture, el } = await open();
      const axis = (testId: string, chart: number) =>
        Array.from(el.querySelectorAll('fg-trend-chart')[chart]!.querySelectorAll(`[data-testid="${testId}"] > span`)).map((s) => s.textContent?.trim());
      expect(axis('trend-x-axis', 0)).toEqual([-6, -3, 0].map((offset) => formatDayShort(addDays(todayId(), offset))));
      expect(axis('trend-y-axis', 0)).toEqual(['8.123', '0']);
      expect(axis('trend-y-axis', 1)).toEqual(['72 lpm']);
      expect(axis('trend-y-axis', 2)).toEqual(['97 %']);
      range(el, '30 días')?.click();
      await flush(fixture);
      expect(axis('trend-x-axis', 0)).toEqual([-29, -15, 0].map((offset) => formatDayShort(addDays(todayId(), offset))));
    });

    it('switches to 30 days and reloads the window', async () => {
      const { fixture, el } = await open();
      range(el, '30 días')?.click();
      await flush(fixture);
      expect(repo.listRange).toHaveBeenCalledWith(addDays(todayId(), -29), todayId());
      expect(range(el, '30 días')?.getAttribute('aria-pressed')).toBe('true');
      expect(charts(el)[0]?.getAttribute('aria-label')).toBe('Pasos por día, últimos 30 días');
    });

    it('says so, without charts, when the period has no data', async () => {
      stored = null;
      const { el } = await open();
      expect(el.textContent?.match(/Sin datos en este período/g)).toHaveLength(3);
      expect(charts(el)).toHaveLength(0);
    });

    it('reloads the trend after a sync', async () => {
      stored = null;
      const { fixture, el } = await open();
      expect(charts(el)).toHaveLength(0);
      stored = today;
      button(el)?.click();
      await flush(fixture);
      expect(charts(el)).toHaveLength(3);
    });

    it('shows an error when the trend cannot be read, keeping the rest of the page', async () => {
      repo.listRange.mockImplementation((from: string, to: string) =>
        from === to ? Promise.resolve([{ id: from, ...today }]) : rejectLater(new Error('db')),
      );
      const { el } = await open();
      expect(el.querySelector('[role="alert"]')?.textContent).toContain('No se pudo cargar la tendencia.');
      expect(el.textContent).toContain('8.123');
    });
  });
});
