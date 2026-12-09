import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import {
  choose, control, fillProfile, goalsUrl, openCatalog, seedWeight, setupCatalog, text, typeIn, view,
} from './goals.testing';

const reference = (harness: RouterTestingHarness): string =>
  Array.from(view(harness).querySelectorAll('[data-reference]'), (el) => el.textContent?.trim()).join(' · ');

describe('GoalsPage — profile and calculated targets', () => {
  setupCatalog();
  beforeEach(() => seedWeight(80));

  it('opens empty with «Metas» as title and asks for the data before showing targets', async () => {
    const harness = await openCatalog(goalsUrl);

    expect(view(harness).querySelector('h1')?.textContent?.trim()).toBe('Metas');
    expect(control(harness, 'Sexo').value).toBe('');
    expect(control(harness, 'Objetivo').value).toBe('maintain');
    expect(control(harness, 'Proteína (g por kg)').value).toBe('1,8');
    expect(text(harness)).toContain('Completá tus datos para ver las metas.');
    expect(view(harness).querySelector('[data-reference]')).toBeNull();
  });

  it('shows the plain-words activity levels with their factor', async () => {
    const harness = await openCatalog(goalsUrl);

    const options = Array.from(control(harness, 'Nivel de actividad').querySelectorAll('option'), (o) => o.textContent?.trim());
    expect(options).toEqual([
      'Elegí uno',
      'Sedentario: casi no hacés ejercicio (×1,2)',
      'Ligero: ejercicio 1 a 3 días por semana (×1,375)',
      'Moderado: ejercicio 3 a 5 días por semana (×1,55)',
      'Alto: ejercicio 6 a 7 días por semana (×1,725)',
      'Muy alto: entrenás fuerte o tu trabajo es físico (×1,9)',
    ]);
  });

  it('calculates the worked example live, with the estimation disclaimer visible', async () => {
    const harness = await openCatalog(goalsUrl);

    fillProfile(harness);
    await harness.fixture.whenStable();
    harness.detectChanges();

    expect(reference(harness)).toBe('Calculada: 2759 kcal · Calculada: 144 g · Calculada: 373 g · Calculada: 77 g');
    expect(text(harness)).toContain('Reposo: 1780 kcal · Mantenimiento: 2759 kcal');
    expect(text(harness)).toContain('Es una estimación; no reemplaza a un profesional de la salud.');
  });

  it('asks for the pace only when losing and applies it (0,5 % per week = −440 kcal)', async () => {
    const harness = await openCatalog(goalsUrl);
    fillProfile(harness);
    expect(() => control(harness, 'Ritmo')).toThrow();

    choose(harness, 'Objetivo', 'lose');
    harness.detectChanges();

    const paces = Array.from(control(harness, 'Ritmo').querySelectorAll('option'), (o) => o.textContent?.trim());
    expect(paces).toEqual(['0,5 % por semana', '1 % por semana']);
    expect(reference(harness)).toContain('Calculada: 2319 kcal');
    choose(harness, 'Ritmo', '1');
    harness.detectChanges();
    expect(reference(harness)).toContain('Calculada: 1879 kcal');
  });

  it('follows the protein per kg', async () => {
    const harness = await openCatalog(goalsUrl);
    fillProfile(harness);

    typeIn(harness, 'Proteína (g por kg)', '2');
    harness.detectChanges();

    expect(reference(harness)).toContain('Calculada: 160 g');
  });

  it('shows the domain message when the data cannot be calculated', async () => {
    const harness = await openCatalog(goalsUrl);
    fillProfile(harness);

    typeIn(harness, 'Altura', '50');
    harness.detectChanges();

    expect(text(harness)).toContain('la altura debe estar entre 100 y 250 cm');
    expect(view(harness).querySelector('[data-reference]')).toBeNull();
  });

  it('goes back through the shared up navigation from the header button', async () => {
    const harness = await openCatalog(goalsUrl);
    const navigate = jest.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

    view(harness).querySelector<HTMLButtonElement>('button[aria-label="Volver"]')!.click();

    expect(navigate).toHaveBeenCalledTimes(1);
  });
});
