import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { openCatalog, view } from './catalog.testing';
import { setupSection } from '../components/nutrition-section.testing';

describe('NutritionDayPage', () => {
  setupSection();

  it('has a «Volver» back button in the header that navigates to Inicio, next to the «Comidas» h1', async () => {
    const page = await openCatalog('/nutrition');
    const navigate = jest.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const el = view(page);

    const back = el.querySelector<HTMLButtonElement>('fg-page-header button[aria-label="Volver"]');
    expect(back).not.toBeNull();
    expect(back?.querySelector('fg-icon svg')).not.toBeNull();
    expect(el.querySelectorAll('button[aria-label="Volver"]')).toHaveLength(1);
    expect([...el.querySelectorAll('h1')].map((h) => h.textContent?.trim())).toEqual(['Comidas']);
    expect([...el.querySelectorAll('h2')].map((h) => h.textContent?.trim())).toEqual(['Consumido hoy', 'Agregar rápido', 'Comidas del día']);
    expect(el.querySelector('section')?.getAttribute('aria-label')).toBe('Comidas');
    expect(navigate).not.toHaveBeenCalled();
    back!.click();
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith('/', { replaceUrl: true });
  });

  it('links to the «Metas» form next to «Mis alimentos»', async () => {
    const page = await openCatalog('/nutrition');

    const link = [...view(page).querySelectorAll('a')].find((a) => a.textContent?.trim() === 'Metas');
    expect(link?.getAttribute('href')).toBe('/nutrition/goals');
  });
});
