import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import type { CompositionReport } from '../../domain/composition-report.entity';
import { ListCompositionReportsUseCase } from '../../domain/use-cases/list-composition-reports.use-case';
import { CompositionSectionComponent } from './composition-section.component';
import { FgTrendChartComponent } from './trend-chart.component';

const JANUARY: CompositionReport = {
  id: '2025-01-15',
  adiposeKg: 20,
  muscleKg: 40,
  boneKg: 8,
  residualKg: 8,
  skinKg: 4,
  sumSixSkinfoldsMm: 95,
  updatedAt: 1,
};
const APRIL: CompositionReport = {
  id: '2025-04-15',
  adiposeKg: 19,
  muscleKg: 40.5,
  boneKg: 8,
  residualKg: 7.9,
  skinKg: 3.9,
  sumSixSkinfoldsMm: 88,
  updatedAt: 2,
};

async function flush(fixture: ComponentFixture<CompositionSectionComponent>): Promise<void> {
  fixture.detectChanges();
  await fixture.whenStable();
  await new Promise<void>((resolve) => setTimeout(resolve));
  fixture.detectChanges();
}

/** See health.page.spec.ts: reject after a task turn so zone.js sees the catch first. */
function rejectLater<T>(error: Error): Promise<T> {
  return new Promise<T>((_resolve, reject) => setTimeout(() => reject(error)));
}

/** The text of each child of an element, joined with " | " (a flex row has no whitespace between them). */
const cells = (el: Element): string => Array.from(el.children).map((c) => c.textContent?.replace(/\s+/g, ' ').trim()).join(' | ');

describe('CompositionSectionComponent', () => {
  const list = { execute: jest.fn() };
  let navigate: jest.SpyInstance;

  async function open() {
    const fixture = TestBed.createComponent(CompositionSectionComponent);
    await flush(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const charts = fixture.debugElement.queryAll(By.directive(FgTrendChartComponent)).map((d) => d.componentInstance as FgTrendChartComponent);
    const button = (text: string) => Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.trim() === text);
    return { el, charts, button };
  }

  beforeEach(() => {
    list.execute.mockReset().mockResolvedValue([]);
    TestBed.configureTestingModule({
      imports: [CompositionSectionComponent],
      providers: [provideRouter([]), { provide: ListCompositionReportsUseCase, useValue: list }],
    });
    navigate = jest.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  });

  it('invites to the first report when there is none', async () => {
    const { el, charts, button } = await open();
    expect(el.querySelector('h2')?.textContent).toBe('Composición');
    expect(el.textContent).toContain('Todavía no cargaste ningún informe de composición.');
    expect(button('Cargar informe')).toBeUndefined();
    expect(charts).toHaveLength(0);
    expect(el.querySelector('ul')).toBeNull();
    button('Cargar primer informe')!.click();
    expect(navigate).toHaveBeenCalledWith(['/health', 'composition', 'new']);
  });

  it('shows the latest report with each mass in kg and %, the total and the sum of 6 skinfolds', async () => {
    list.execute.mockResolvedValue([JANUARY, APRIL]);
    const { el } = await open();
    expect(el.textContent).toContain('Último informe: 15 abr 2025');
    const rows = Array.from(el.querySelectorAll('dl > div')).map(cells);
    expect(rows).toEqual([
      'Masa adiposa | 19,00 kg · 24,0 % −1,00 kg',
      'Masa muscular | 40,50 kg · 51,1 % +0,50 kg',
      'Masa ósea | 8,00 kg · 10,1 % 0,00 kg',
      'Masa residual | 7,90 kg · 10,0 % −0,10 kg',
      'Masa de la piel | 3,90 kg · 4,9 % −0,10 kg',
      'Total | 79,30 kg',
      'Suma de 6 pliegues | 88 mm',
    ]);
    expect(el.textContent).toContain('Diferencia con el informe anterior (15 ene 2025)');
  });

  it('shows no difference and no skinfolds when the only report has neither', async () => {
    list.execute.mockResolvedValue([{ ...JANUARY, sumSixSkinfoldsMm: null }]);
    const { el } = await open();
    expect(el.textContent).toContain('Último informe: 15 ene 2025');
    expect(el.textContent).toContain('20,00 kg · 25,0 %');
    expect(el.textContent).not.toContain('Diferencia con el informe anterior');
    expect(el.textContent).not.toContain('Suma de 6 pliegues');
    expect(el.querySelectorAll('dl > div')).toHaveLength(6);
  });

  it('draws masa adiposa and masa muscular over time, each report on its own day', async () => {
    list.execute.mockResolvedValue([APRIL, JANUARY]);
    const { charts } = await open();
    expect(charts.map((c) => c.label())).toEqual(['Masa adiposa (kg) por informe', 'Masa muscular (kg) por informe']);
    const [adipose, muscle] = charts;
    expect(adipose!.kind()).toBe('line');
    expect(adipose!.connectGaps()).toBe(true);
    expect(adipose!.startDay()).toBe('2025-01-15');
    expect(adipose!.values()).toHaveLength(91);
    expect(adipose!.values().filter((v) => v !== null)).toEqual([20, 19]);
    expect(adipose!.values()[0]).toBe(20);
    expect(adipose!.values()[90]).toBe(19);
    expect(muscle!.values().filter((v) => v !== null)).toEqual([40, 40.5]);
    expect(adipose!.formatValue()(20)).toBe('20,00 kg');
  });

  it('lists the reports newest first, each opening its edit form, and loads a new one', async () => {
    list.execute.mockResolvedValue([JANUARY, APRIL]);
    const { el, button } = await open();
    const links = Array.from(el.querySelectorAll('li a'));
    expect(links.map(cells)).toEqual(['15 abr 2025 | 79,30 kg', '15 ene 2025 | 80,00 kg']);
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['/health/composition/2025-04-15/edit', '/health/composition/2025-01-15/edit']);
    button('Cargar informe')!.click();
    expect(navigate).toHaveBeenCalledWith(['/health', 'composition', 'new']);
  });

  it('says so when the reports cannot be loaded', async () => {
    list.execute.mockImplementation(() => rejectLater(new Error('boom')));
    const { el } = await open();
    expect(el.querySelector('[role="alert"]')?.textContent?.trim()).toBe('No se pudieron cargar los informes de composición.');
    expect(el.querySelector('dl')).toBeNull();
  });
});
