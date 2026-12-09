import { openCatalog, view } from '../pages/catalog.testing';
import { openSection, seedMeal, setupSection } from './nutrition-section.testing';

const titles = ['day-consumed-title', 'quick-add-title', 'day-meals-title'];

const heading = (el: HTMLElement, id: string) => el.querySelector<HTMLElement>(`#${id}`)!;

/** Heading levels in document order: a level may go one deeper at a time, never skip. */
const skipsLevel = (el: HTMLElement, first: number) =>
  [...el.querySelectorAll('h1, h2, h3, h4, h5, h6')].some((h, index, all) => {
    const previous = index === 0 ? first - 1 : Number(all[index - 1]!.tagName[1]);
    return Number(h.tagName[1]) > previous + 1;
  });

const plate = { groupId: 'g1', name: 'Fideos con pollo' };

/** Headings (with their text) that are not one of the three section titles. */
const nested = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6')].filter((h) => !titles.includes(h.id));
const levels = (headings: HTMLElement[], text: string) => headings.filter((h) => h.textContent?.includes(text)).map((h) => h.tagName);
const large = (h: HTMLElement) => h.matches('.t-h1, .t-h2, .t-h3') || h.querySelector('.t-h1, .t-h2, .t-h3') !== null;

describe('Comidas heading hierarchy', () => {
  setupSection();

  it('embedded in Salud renders its three sections one level below the «Comidas» card title, not larger than it', async () => {
    const el = view(await openSection());

    expect(el.querySelector('#nutrition-title')?.tagName).toBe('H2');
    for (const id of titles) {
      const section = heading(el, id);
      expect(section.tagName).toBe('H3');
      expect(section.classList.contains('t-h2')).toBe(false);
      expect(section.classList.contains('text-sm')).toBe(true);
    }
    expect(titles.map((id) => heading(el, id).textContent?.trim())).toEqual(['Consumido hoy', 'Agregar rápido', 'Comidas del día']);
    expect(skipsLevel(el, 2)).toBe(false);
  });

  it('on its own page keeps the three sections as h2 under the «Comidas» h1 with the section size', async () => {
    const el = view(await openCatalog('/nutrition'));

    expect(el.querySelector('h1')?.textContent?.trim()).toBe('Comidas');
    for (const id of titles) {
      const section = heading(el, id);
      expect(section.tagName).toBe('H2');
      expect(section.classList.contains('t-h2')).toBe(true);
    }
    expect(skipsLevel(el, 1)).toBe(false);
  });

  it('embedded in Salud renders the moments, Agua, Frecuentes, Favoritos and plates one level deeper and no larger than the section titles', async () => {
    await seedMeal({ id: 'e1', plate });
    await seedMeal({ id: 'e2', foodName: 'Yogur', meal: 'breakfast' });
    const el = view(await openSection());
    const headings = nested(el);

    expect(levels(headings, 'Desayuno')).toEqual(['H4']);
    expect(levels(headings, 'Almuerzo')).toEqual(['H4']);
    expect(levels(headings, 'Agua')).toEqual(['H4']);
    expect(levels(headings, 'Frecuentes')).toEqual(['H4']);
    expect(levels(headings, 'Favoritos')).toEqual(['H4']);
    expect(levels(headings, plate.name)).toEqual(['H5']);
    expect(headings.some(large)).toBe(false);
    expect(skipsLevel(el, 2)).toBe(false);
  });

  it('on its own page keeps the moments, Agua, Frecuentes, Favoritos and plates at their current level and size', async () => {
    await seedMeal({ id: 'e1', plate });
    const el = view(await openCatalog('/nutrition'));
    const headings = nested(el);

    for (const name of ['Desayuno', 'Almuerzo', 'Merienda', 'Cena', 'Snack', 'Agua', 'Frecuentes', 'Favoritos']) {
      expect(levels(headings, name)).toEqual(['H3']);
    }
    expect(headings.filter((h) => h.tagName === 'H3').every((h) => h.querySelector('.t-h3') !== null || h.matches('.t-h3'))).toBe(true);
    expect(levels(headings, plate.name)).toEqual(['H4']);
    expect(skipsLevel(el, 1)).toBe(false);
  });
});
