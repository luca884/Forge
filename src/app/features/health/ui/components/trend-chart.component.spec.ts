import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FgTrendChartComponent } from './trend-chart.component';

describe('FgTrendChartComponent axes', () => {
  const el = (fixture: ComponentFixture<FgTrendChartComponent>) => fixture.nativeElement as HTMLElement;
  const texts = (fixture: ComponentFixture<FgTrendChartComponent>, testId: string) =>
    Array.from(el(fixture).querySelectorAll(`[data-testid="${testId}"] > span`)).map((s) => s.textContent?.trim());

  function setup(inputs: Record<string, unknown>): ComponentFixture<FgTrendChartComponent> {
    const fixture = TestBed.createComponent(FgTrendChartComponent);
    fixture.componentRef.setInput('label', 'Pasos por día, últimos 7 días');
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
    return fixture;
  }

  const week = [1000, 2000, null, 4000, 3000, 2500, 5000];
  const month = Array.from({ length: 30 }, (_, i) => (i % 2 === 0 ? 100 + i : null));

  it('labels the first, middle and last day of a 7-day period below the chart', () => {
    const fixture = setup({ values: week, startDay: '2026-11-28' });
    expect(texts(fixture, 'trend-x-axis')).toEqual(['28 nov', '1 dic', '4 dic']);
  });

  it('labels the first, middle and last day of a 30-day period', () => {
    const fixture = setup({ values: month, startDay: '2026-11-01' });
    expect(texts(fixture, 'trend-x-axis')).toEqual(['1 nov', '15 nov', '30 nov']);
  });

  it('lays the dates out in HTML, not inside the stretched SVG', () => {
    const fixture = setup({ values: week, startDay: '2026-11-28' });
    expect(el(fixture).querySelector('svg text')).toBeNull();
    expect(el(fixture).querySelector('[data-testid="trend-x-axis"]')?.classList).toContain('justify-between');
  });

  it('shows no dates without a start day', () => {
    const fixture = setup({ values: week });
    expect(el(fixture).querySelector('[data-testid="trend-x-axis"]')).toBeNull();
  });

  it('does not repeat a date when the period is shorter than three days', () => {
    expect(texts(setup({ values: [1, 2], startDay: '2026-11-28' }), 'trend-x-axis')).toEqual(['28 nov', '29 nov']);
    expect(texts(setup({ values: [1], startDay: '2026-11-28' }), 'trend-x-axis')).toEqual(['28 nov']);
  });

  it('shows the largest value on top and zero at the bottom for bars, formatted by the caller', () => {
    const fixture = setup({ values: week, formatValue: (n: number) => `${n} pasos` });
    expect(texts(fixture, 'trend-y-axis')).toEqual(['5000 pasos', '0 pasos']);
  });

  it('shows the highest and lowest value for lines', () => {
    const fixture = setup({ values: [72, null, 60, 90], kind: 'line', formatValue: (n: number) => `${n} lpm` });
    expect(texts(fixture, 'trend-y-axis')).toEqual(['90 lpm', '60 lpm']);
  });

  it('shows a single value once for a flat line', () => {
    const fixture = setup({ values: [null, 70, null], kind: 'line', formatValue: (n: number) => `${n} %` });
    expect(texts(fixture, 'trend-y-axis')).toEqual(['70 %']);
  });

  it('shows no value labels when no day has data, but keeps the dates', () => {
    const fixture = setup({ values: [null, null, null], startDay: '2026-11-28' });
    expect(el(fixture).querySelector('[data-testid="trend-y-axis"]')).toBeNull();
    expect(texts(fixture, 'trend-x-axis')).toEqual(['28 nov', '29 nov', '30 nov']);
  });

  it('gives the value column the same fixed width whatever the labels say, right-aligned', () => {
    const column = (inputs: Record<string, unknown>) =>
      el(setup(inputs)).querySelector('[data-testid="trend-y-column"]')!;
    const long = column({ values: [3449, 100], formatValue: (n: number) => `${n} lpm largo` });
    const short = column({ values: [98, 90], kind: 'line', formatValue: (n: number) => `${n} %` });
    const empty = column({ values: [null, null] });
    for (const c of [long, short, empty]) {
      expect(c.classList).toContain('w-14');
      expect(c.classList).toContain('shrink-0');
      expect(c.classList).toContain('text-right');
      expect(c.classList).toContain('tabular-nums');
    }
  });

  it('offsets the dates by the width of the value column, so they sit under the plot', () => {
    const fixture = setup({ values: week, startDay: '2026-11-28' });
    const x = el(fixture).querySelector('[data-testid="trend-x-axis"]')!;
    const y = el(fixture).querySelector('[data-testid="trend-y-column"]')!;
    expect(y.classList).toContain('w-14');
    expect(x.classList).toContain('ml-14');
    expect(x.classList).toContain('justify-between');
  });

  it('separates the chart from the line above it', () => {
    const fixture = setup({ values: week });
    expect(el(fixture).firstElementChild?.classList).toContain('mt-2');
  });

  it('centers the value labels on the plotted extremes: bars on the top and baseline, lines on the inset ones', () => {
    const bars = el(setup({ values: week })).querySelector('[data-testid="trend-y-axis"]')!;
    expect(bars.classList).toContain('-my-1.5');
    expect(bars.classList).toContain('h-[5.75rem]');
    const line = el(setup({ values: [60, 90], kind: 'line' })).querySelector('[data-testid="trend-y-axis"]')!;
    expect(line.classList).not.toContain('-my-1.5');
    expect(line.classList).toContain('h-20');
  });

  it('keeps the accessible image and its label', () => {
    const fixture = setup({ values: week, startDay: '2026-11-28' });
    expect(el(fixture).querySelector('svg[role="img"]')?.getAttribute('aria-label')).toBe('Pasos por día, últimos 7 días');
  });
});
