import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { UserPreferencesService } from '@core/profile/user-preferences.service';
import type { BodyEntry } from '../../domain/body-entry.entity';
import { addDays } from '../../domain/health-trend';
import { localDayId } from '../../domain/local-day';
import { GetLatestBodyEntryUseCase } from '../../domain/use-cases/get-latest-body-entry.use-case';
import { ListBodyEntriesUseCase } from '../../domain/use-cases/list-body-entries.use-case';
import { formatDayShort } from '../format/body-format';
import { BodySectionComponent } from './body-section.component';
import { FgTrendChartComponent } from './trend-chart.component';

const entry = (id: string, change: Partial<BodyEntry> = {}): BodyEntry => ({
  id,
  weightKg: null,
  waistCm: null,
  hipCm: null,
  chestCm: null,
  armCm: null,
  thighCm: null,
  calfCm: null,
  updatedAt: 1,
  ...change,
});

@Component({
  standalone: true,
  imports: [BodySectionComponent],
  template: `<fg-body-section [range]="range()" />`,
})
class HostComponent {
  readonly range = signal<7 | 30>(7);
}

async function flush(fixture: ComponentFixture<HostComponent>): Promise<void> {
  fixture.detectChanges();
  await fixture.whenStable();
  await new Promise<void>((resolve) => setTimeout(resolve));
  fixture.detectChanges();
}

/** See health.page.spec.ts: reject after a task turn so zone.js sees the catch first. */
function rejectLater<T>(error: Error): Promise<T> {
  return new Promise<T>((_resolve, reject) => setTimeout(() => reject(error)));
}

describe('BodySectionComponent', () => {
  const today = localDayId(new Date());
  const latest = { execute: jest.fn() };
  const list = { execute: jest.fn() };
  const prefs = { unit: signal<'kg' | 'lb'>('kg'), loadOnce: jest.fn() };
  let navigate: jest.SpyInstance;

  async function open() {
    const fixture = TestBed.createComponent(HostComponent);
    await flush(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const chart = (label: string) =>
      fixture.debugElement
        .queryAll(By.directive(FgTrendChartComponent))
        .map((d) => d.componentInstance as FgTrendChartComponent)
        .find((c) => c.label() === label);
    const button = (text: string) => Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.trim() === text);
    return { fixture, el, chart, button };
  }

  beforeEach(() => {
    prefs.unit.set('kg');
    prefs.loadOnce.mockReset().mockResolvedValue(undefined);
    latest.execute.mockReset().mockResolvedValue(null);
    list.execute.mockReset().mockResolvedValue([]);
    TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [
        provideRouter([]),
        { provide: UserPreferencesService, useValue: prefs },
        { provide: GetLatestBodyEntryUseCase, useValue: latest },
        { provide: ListBodyEntriesUseCase, useValue: list },
      ],
    });
    navigate = jest.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  });

  it('invites to the first entry when there is none', async () => {
    const { el, button } = await open();
    expect(el.textContent).toContain('Cuerpo');
    expect(el.textContent).toContain('Todavía no cargaste tu peso ni tus medidas.');
    expect(button('Editar')).toBeUndefined();
    expect(el.querySelector('details')).toBeNull();
    expect(el.querySelector('fg-trend-chart')).toBeNull();
    button('Cargar registro')!.click();
    expect(navigate).toHaveBeenCalledWith(['/health', 'body', 'new']);
  });

  it('shows the latest entry with only the measurements it has, and edits it', async () => {
    latest.execute.mockResolvedValue(entry('2026-11-28', { weightKg: 82.4, waistCm: 84, calfCm: 38.5 }));
    const { el, button } = await open();
    expect(el.textContent).toContain('Último registro: 28 nov');
    expect(el.textContent).toContain('82,4 kg');
    expect(el.textContent).toContain('Cintura');
    expect(el.textContent).toContain('84 cm');
    expect(el.textContent).toContain('Gemelo');
    expect(el.textContent).toContain('38,5 cm');
    expect(el.textContent).not.toContain('Cadera');
    expect(el.textContent).not.toContain('Todavía no cargaste');
    button('Editar')!.click();
    expect(navigate).toHaveBeenCalledWith(['/health', 'body', '2026-11-28', 'edit']);
    button('Cargar registro')!.click();
    expect(navigate).toHaveBeenCalledWith(['/health', 'body', 'new']);
  });

  it('shows the weight in lb when the profile prefers it', async () => {
    prefs.unit.set('lb');
    latest.execute.mockResolvedValue(entry('2026-11-28', { weightKg: 82.4 }));
    const { el } = await open();
    expect(el.textContent).toContain('181,7 lb');
    expect(el.textContent).not.toContain('Peso: —');
  });

  it('draws the weight of each day of the period in the profile unit, with the change', async () => {
    prefs.unit.set('lb');
    latest.execute.mockResolvedValue(entry(today, { weightKg: 82.4 }));
    list.execute.mockResolvedValue([entry(addDays(today, -3), { weightKg: 83 }), entry(today, { weightKg: 82.4 })]);
    const { el, chart } = await open();
    expect(list.execute).toHaveBeenCalledWith(addDays(today, -6), today);
    const values = chart('Peso por día, últimos 7 días')!.values();
    expect(values).toHaveLength(7);
    expect(values.filter((v) => v === null)).toHaveLength(5);
    expect(values[3]).toBeCloseTo(83 * 2.20462, 6);
    expect(values[6]).toBeCloseTo(82.4 * 2.20462, 6);
    expect(chart('Peso por día, últimos 7 días')!.kind()).toBe('line');
    expect(chart('Peso por día, últimos 7 días')!.connectGaps()).toBe(true);
    const svg = el.querySelector('svg[aria-label="Peso por día, últimos 7 días"]')!;
    expect(svg.querySelectorAll('polyline')).toHaveLength(1);
    expect(el.textContent).toContain('Cambio en el período: −1,3 lb');
  });

  it('draws each measurement that has data in the period, and no change with a single weight', async () => {
    latest.execute.mockResolvedValue(entry(today, { weightKg: 82.4, waistCm: 84 }));
    list.execute.mockResolvedValue([entry(addDays(today, -1), { waistCm: 85 }), entry(today, { weightKg: 82.4, waistCm: 84 })]);
    const { el, chart } = await open();
    expect(chart('Cintura por día, últimos 7 días')!.values().slice(5)).toEqual([85, 84]);
    expect(chart('Cintura por día, últimos 7 días')!.connectGaps()).toBe(true);
    expect(chart('Cadera por día, últimos 7 días')).toBeUndefined();
    expect(chart('Peso por día, últimos 7 días')).toBeDefined();
    expect(el.textContent).not.toContain('Cambio en el período');
  });

  it('shows the dates of the period and the value range of each series in its unit', async () => {
    prefs.unit.set('lb');
    latest.execute.mockResolvedValue(entry(today, { weightKg: 82.4, waistCm: 84 }));
    list.execute.mockResolvedValueOnce([entry(addDays(today, -3), { weightKg: 83, waistCm: 85.5 }), entry(today, { weightKg: 82.4, waistCm: 84 })]);
    const { fixture, el } = await open();
    const axis = (label: string, testId: string) =>
      Array.from(el.querySelector(`svg[aria-label="${label}"]`)!.closest('fg-trend-chart')!.querySelectorAll(`[data-testid="${testId}"] > span`)).map((s) => s.textContent?.trim());
    const dates = (offsets: number[]) => offsets.map((offset) => formatDayShort(addDays(today, offset)));
    expect(axis('Peso por día, últimos 7 días', 'trend-x-axis')).toEqual(dates([-6, -3, 0]));
    expect(axis('Peso por día, últimos 7 días', 'trend-y-axis')).toEqual(['183 lb', '181,7 lb']);
    expect(axis('Cintura por día, últimos 7 días', 'trend-y-axis')).toEqual(['85,5 cm', '84 cm']);
    prefs.unit.set('kg');
    list.execute.mockResolvedValueOnce([entry(addDays(today, -3), { weightKg: 83 }), entry(today, { weightKg: 82.4 })]);
    fixture.componentInstance.range.set(30);
    await flush(fixture);
    expect(axis('Peso por día, últimos 30 días', 'trend-x-axis')).toEqual(dates([-29, -15, 0]));
    expect(axis('Peso por día, últimos 30 días', 'trend-y-axis')).toEqual(['83 kg', '82,4 kg']);
  });

  it('reloads the period when the range changes', async () => {
    const latestEntry = entry(today, { weightKg: 82.4 });
    const withinMonth = entry(addDays(today, -12), { calfCm: 38 });
    latest.execute.mockResolvedValue(latestEntry);
    list.execute.mockResolvedValueOnce([latestEntry]).mockResolvedValueOnce([withinMonth, latestEntry]);
    const { fixture, chart } = await open();
    expect(chart('Gemelo por día, últimos 7 días')).toBeUndefined();
    fixture.componentInstance.range.set(30);
    await flush(fixture);
    expect(list.execute).toHaveBeenLastCalledWith(addDays(today, -29), today);
    expect(chart('Peso por día, últimos 30 días')!.values()).toHaveLength(30);
    expect(chart('Gemelo por día, últimos 30 días')!.values()[17]).toBe(38);
  });

  it('keeps the full history outside the chart period and uses the profile unit', async () => {
    const latestEntry = entry(today, { weightKg: 82.4 });
    const older = entry(addDays(today, -60), { waistCm: 84.5 });
    latest.execute.mockResolvedValue(latestEntry);
    list.execute.mockResolvedValueOnce([latestEntry]).mockResolvedValueOnce([older, latestEntry]).mockResolvedValueOnce([latestEntry]);
    const { fixture, el, chart } = await open();
    const history = el.querySelector('details');
    expect(history?.querySelector('summary')?.textContent?.trim()).toBe('Historial de registros');
    expect(history!.open).toBe(false);
    expect(list.execute).toHaveBeenCalledTimes(1);
    history!.open = true;
    history!.dispatchEvent(new Event('toggle'));
    await flush(fixture);

    const recordLinks = () => Array.from(history!.querySelectorAll('a'));
    expect(recordLinks().map((link) => link.getAttribute('href'))).toEqual([
      `/health/body/${today}/edit`,
      `/health/body/${older.id}/edit`,
    ]);
    expect(recordLinks()[0]!.textContent).toContain('82,4 kg');
    expect(recordLinks()[1]!.textContent).toContain('84,5 cm');
    expect(recordLinks()[1]!.textContent).not.toContain('Peso');
    expect(chart('Cintura por día, últimos 7 días')).toBeUndefined();

    prefs.unit.set('lb');
    fixture.componentInstance.range.set(30);
    await flush(fixture);
    expect(recordLinks()[0]!.textContent).toContain('181,7 lb');
    expect(recordLinks()[1]!.textContent).toContain('84,5 cm');
    expect(chart('Cintura por día, últimos 30 días')).toBeUndefined();
    expect(list.execute).toHaveBeenCalledTimes(3);
  });

  it('says so when it cannot load', async () => {
    list.execute.mockImplementation(() => rejectLater(new Error('db')));
    const { fixture, el } = await open();
    await flush(fixture);
    expect(el.querySelector('[role="alert"]')?.textContent?.trim()).toBe('No se pudo cargar el peso y las medidas.');
  });
});
