import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../../app.routes';
import { ForgeDatabaseService } from '@core/db/forge-database.service';
import { EventBus } from '@core/shared/events/event-bus';
import { InMemoryEventBus } from '@core/shared/events/in-memory-event-bus';
import { ProfileRepository } from '@features/profile/domain/profile.repository';
import { localDayId } from '@features/health/domain/local-day';
import { addDays } from '@features/health/domain/health-trend';
import { groupDiary } from '../domain/diary';
import { ListDiaryUseCase } from '../domain/use-cases/list-diary.use-case';

jest.mock('@features/training/ui/services/rest-timer-worker.factory', () => ({
  createRestTimerWorker: () => null,
}));

describe('Inicio', () => {
  let execute: jest.SpyInstance;
  const now = new Date();
  const today = localDayId(now);
  const yesterday = addDays(today, -1);

  beforeEach(async () => {
    execute = jest.spyOn(ListDiaryUseCase.prototype, 'execute').mockResolvedValue([]);
    TestBed.configureTestingModule({ providers: [
      provideRouter(routes),
      { provide: EventBus, useClass: InMemoryEventBus },
      { provide: ProfileRepository, useValue: { get: async () => null } },
    ] });
    await TestBed.inject(ForgeDatabaseService).open();
  });

  afterEach(async () => {
    execute.mockRestore();
    await TestBed.inject(ForgeDatabaseService).delete();
  });

  async function open(url = '/'): Promise<HTMLElement> {
    const page = await RouterTestingHarness.create(url);
    await page.fixture.whenStable();
    page.detectChanges();
    return page.routeNativeElement!;
  }

  it('pone las cuatro áreas antes del diario y no duplica Primer uso', async () => {
    const page = await open();
    const areas = page.querySelector('nav[aria-label="Áreas"]')!;
    const diary = page.querySelector('section[aria-labelledby="diario-title"]')!;
    expect(Array.from(areas?.querySelectorAll('a') ?? [], (link) => [
      link.querySelector('h2')?.textContent, link.getAttribute('href'),
    ])).toEqual([
      ['Entrenar', '/training'], ['Comidas', '/nutrition'],
      ['Cuerpo/Salud', '/health'], ['Recorridos', '/activities'],
    ]);
    expect(areas.compareDocumentPosition(diary) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(diary.querySelector('h2')?.textContent).toBe('Diario de hoy');
    expect(page.querySelector('fg-first-use')).toBeNull();
  });

  it('muestra el estado vacío cuando no hay registros', async () => {
    expect((await open()).textContent).toContain('Todavía no hay registros.');
  });

  it.each(['/', '/history'])('muestra días y solo la hora real de un recorrido en %s', async (url) => {
    const startedAt = +new Date(now.getFullYear(), now.getMonth(), now.getDate(), 18, 5);
    execute.mockResolvedValue(groupDiary({
      sessions: [{
        id: 'session', routineId: 'routine', dayId: 'training-day', date: yesterday,
        startedAt: new Date(yesterday + 'T07:15:00'), createdAt: now, updatedAt: now, status: 'completed',
      }],
      activities: [{
        id: 'walk', name: 'Vuelta al parque', type: 'walk', startedAt, importedAt: startedAt,
        stats: { distanceMeters: 3400, elapsedSeconds: 2280, movingSeconds: null, avgSpeedKmh: null, elevationGainMeters: null },
      }, {
        id: 'undated', name: 'Recorrido sin hora', type: 'walk', startedAt: null, importedAt: startedAt,
        stats: { distanceMeters: 10, elapsedSeconds: null, movingSeconds: null, avgSpeedKmh: null, elevationGainMeters: null },
      }],
      meals: [{
        id: 'meal', day: today, meal: 'lunch', foodId: null, foodName: 'Arroz', grams: 50,
        kcalPer100g: 120, proteinPer100g: 3, carbsPer100g: 25, fatPer100g: 1, updatedAt: startedAt,
      }],
      bodies: [{
        id: yesterday, weightKg: 72, waistCm: null, hipCm: null, chestCm: null, armCm: null,
        thighCm: null, calfCm: null, updatedAt: startedAt,
      }],
    }, yesterday, today));
    const page = await open(url);
    if (url === '/history') {
      expect(page.querySelector('h1')?.textContent).toBe('Historial');
      expect(page.querySelector('nav[aria-label="Áreas"]')).toBeNull();
    }
    expect(execute).toHaveBeenCalledWith(expect.any(String), today);
    expect(Array.from(page.querySelectorAll('h2 time, h3 time'), (time) => time.textContent?.trim())).toEqual(['Hoy', 'Ayer']);
    expect(Array.from(page.querySelectorAll('li time'), (time) => time.textContent?.trim())).toEqual(['18:05', '07:15']);
    expect(page.textContent).toContain('Vuelta al parque');
    expect(page.textContent).toContain('Almuerzo');
    expect(page.textContent).toContain('Registro corporal');
  });
});
