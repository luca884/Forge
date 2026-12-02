import { randomUUID } from 'node:crypto';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { ForgeDatabaseService } from '@core/db/forge-database.service';
import { EventBus } from '@core/shared/events/event-bus';
import { InMemoryEventBus } from '@core/shared/events/in-memory-event-bus';
import { ProfileRepository } from '@features/profile/domain/profile.repository';
import { routes } from './app.routes';

jest.mock('@features/training/ui/services/rest-timer-worker.factory', () => ({
  createRestTimerWorker: () => null,
}));

async function waitFor(page: RouterTestingHarness, selector: string): Promise<Element> {
  // IndexedDB work may finish outside Zone; wait for its public DOM result.
  const deadline = Date.now() + 1000;
  do {
    page.detectChanges();
    const element = page.routeNativeElement?.querySelector(selector);
    if (element) return element;
    await new Promise<void>((resolve) => setTimeout(resolve));
  } while (Date.now() < deadline);
  throw new Error(`No se mostró ${selector} en ${TestBed.inject(Router).url}`);
}

describe('application routes', () => {
  beforeAll(() => {
    // jsdom lacks randomUUID, which the exercise catalog uses when it seeds.
    if (!globalThis.crypto.randomUUID) {
      Object.defineProperty(globalThis.crypto, 'randomUUID', { configurable: true, value: randomUUID });
    }
  });

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [
      provideRouter(routes),
      { provide: EventBus, useClass: InMemoryEventBus },
      { provide: ProfileRepository, useValue: { get: async () => null } },
    ] });
    await TestBed.inject(ForgeDatabaseService).open();
  });

  afterEach(async () => {
    await TestBed.inject(ForgeDatabaseService).delete();
  });

  it.each(['/', '/ruta-inexistente'])('opens Inicio at %s', async (url) => {
    const page = await RouterTestingHarness.create(url);
    expect(TestBed.inject(Router).url).toBe('/');
    expect(page.routeNativeElement?.querySelector('h1')?.textContent).toBe('Inicio');
    expect((await waitFor(page, 'fg-empty-state')).textContent).toContain('Todavía no hay registros.');
  });

  it('keeps the three training destinations reachable without an active routine', async () => {
    const page = await RouterTestingHarness.create('/training');
    await waitFor(page, 'fg-first-use');
    const links = page.routeNativeElement?.querySelectorAll('nav[aria-label="Entrenar"] a') ?? [];
    expect(Array.from(links, (link) => [link.textContent?.trim(), link.getAttribute('href')])).toEqual([
      ['Rutinas', '/routines'], ['Ejercicios', '/exercises'], ['Progreso', '/progress'],
    ]);
  });

  it.each([
    ['/health', 'Salud'],
    ['/activities', 'Recorridos'],
    ['/routines', 'Rutinas'],
    ['/exercises', 'Ejercicios'],
    ['/progress', 'Progreso'],
    ['/profile', 'Perfil'],
  ])('opens %s directly', async (url, heading) => {
    const page = await RouterTestingHarness.create(url);
    expect(TestBed.inject(Router).url).toBe(url);
    expect(page.routeNativeElement?.querySelector('h1')?.textContent?.trim()).toBe(heading);
    if (url === '/exercises') await waitFor(page, '[data-exercise-row]');
  });

  it('opens /history directly with the diary and no area cards', async () => {
    const page = await RouterTestingHarness.create('/history');
    expect(TestBed.inject(Router).url).toBe('/history');
    expect(page.routeNativeElement?.querySelector('h1')?.textContent).toBe('Historial');
    expect((await waitFor(page, 'fg-empty-state')).textContent).toContain('Todavía no hay registros.');
    expect(page.routeNativeElement?.querySelector('nav[aria-label="Áreas"]')).toBeNull();
  });

  it.each([
    ['/training', 'Hoy'],
    ['/nutrition', 'Comidas del día'],
  ])('opens %s directly', async (url, heading) => {
    const page = await RouterTestingHarness.create(url);
    expect(TestBed.inject(Router).url).toBe(url);
    expect(page.routeNativeElement?.querySelector('h1')?.textContent).toBe(heading);
    if (url === '/nutrition') {
      expect((await waitFor(page, 'fg-nutrition-section [aria-busy="false"]')).textContent)
        .toContain('Todavía no cargaste comidas este día.');
    } else {
      expect((await waitFor(page, 'fg-first-use')).textContent).toContain('Empezá en 3 pasos');
    }
  });
});
