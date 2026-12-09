import { click, openCatalog, rice, seedCatalog, view } from '../pages/catalog.testing';
import { useSequentialIds } from '../pages/plates.testing';
import { previousDay, seedMeal, setupSection, today, yesterday } from './nutrition-section.testing';
import { buttonByLabel, db, lastToast, pressUndo, text, until } from './nutrition-section.quick.testing';

const water = (page: Parameters<typeof view>[0]) => view(page).querySelector('fg-water-card p')?.textContent?.replace(/\s+/g, ' ').trim();
const glass = (page: Parameters<typeof view>[0]) => [...view(page).querySelectorAll('button')].find((b) => b.textContent?.trim() === '+ Vaso 250 ml')!;
const star = (page: Parameters<typeof view>[0], name: string, index = 0) => view(page).querySelectorAll<HTMLButtonElement>(`button[aria-label="Favorito: ${name}"]`)[index]!;
const foldCount = (page: Parameters<typeof view>[0], title: string) =>
  [...view(page).querySelectorAll('fg-quick-fold h3 button')].find((b) => b.textContent?.includes(title))?.textContent?.replace(/\s+/g, ' ').trim();

describe('Agregar rápido: agua y favoritos', () => {
  setupSection();
  useSequentialIds();
  beforeEach(() => jest.spyOn(Date.prototype, 'getHours').mockReturnValue(20));

  it('always shows the water tile; a glass adds 250 ml to the day, shows the total, and undo takes it back', async () => {
    const page = await openCatalog('/nutrition');
    expect(water(page)).toBe('Hoy: 0 vasos · 0 ml');
    glass(page).click();
    await until(page, () => water(page) === 'Hoy: 1 vaso · 250 ml');
    expect(await db().waterEntries.toArray()).toMatchObject([{ day: today, ml: 250 }]);
    expect(lastToast()).toMatchObject({ title: 'Agregaste un vaso de agua. Hoy: 1 vaso (250 ml).', action: { label: 'Deshacer' } });
    glass(page).click();
    await until(page, () => water(page) === 'Hoy: 2 vasos · 500 ml');
    expect(lastToast().title).toBe('Agregaste un vaso de agua. Hoy: 2 vasos (500 ml).');
    expect(text(page)).toContain('Agua500 ml');

    await pressUndo(page, () => water(page) === 'Hoy: 1 vaso · 250 ml');
    expect(await db().waterEntries.count()).toBe(1);
    expect(document.activeElement).toBe(glass(page));
  });

  it('adds the water to the day being shown, not to today', async () => {
    const page = await openCatalog('/nutrition');
    await click(page, previousDay);
    expect(water(page)).toBe('Ayer: 0 vasos · 0 ml');
    glass(page).click();
    await until(page, () => water(page) === 'Ayer: 1 vaso · 250 ml');
    expect(await db().waterEntries.toArray()).toMatchObject([{ day: yesterday }]);
  });

  it('starts with Frecuentes open and Favoritos collapsed, each with its count, and says so when they are empty', async () => {
    const page = await openCatalog('/nutrition');
    const toggles = [...view(page).querySelectorAll<HTMLButtonElement>('fg-quick-fold h3 button')];
    expect(toggles.map((b) => [b.querySelector('span')?.textContent?.trim(), b.getAttribute('aria-expanded')])).toEqual([['Frecuentes0 ítems · Últimas 4 semanas', 'true'], ['Favoritos0 ítems', 'false']]);
    expect(text(page)).toContain('Todavía no hay frecuentes. Aparecen acá lo que más registrás en las últimas 4 semanas.');
    expect(text(page)).toContain('Todavía no tenés favoritos. Marcá con la estrella un alimento o un plato para tenerlo acá.');
    await click(page, 'Favoritos0 ítems');
    expect(toggles[1]!.getAttribute('aria-expanded')).toBe('true');
    expect(view(page).querySelector('#quick-favorites-panel')?.hasAttribute('inert')).toBe(false);
    expect(view(page).querySelector('#quick-frequent-panel')?.hasAttribute('inert')).toBe(false);
  });

  it('a star on a frequent item moves it into Favoritos, and unstarring takes it out again', async () => {
    await seedCatalog(rice);
    await seedMeal({ id: 'seed', foodId: 'arroz', foodName: 'Arroz', grams: 150 });
    const page = await openCatalog('/nutrition');
    expect(foldCount(page, 'Frecuentes')).toBe('Frecuentes1 ítem · Últimas 4 semanas');
    expect(foldCount(page, 'Favoritos')).toBe('Favoritos0 ítems');
    expect(star(page, 'Arroz').getAttribute('aria-pressed')).toBe('false');

    star(page, 'Arroz').click();
    await until(page, () => foldCount(page, 'Favoritos') === 'Favoritos1 ítem');
    expect((await db().foods.get('arroz'))?.favorite).toBe(true);
    expect([star(page, 'Arroz', 0), star(page, 'Arroz', 1)].map((s) => s.getAttribute('aria-pressed'))).toEqual(['true', 'true']);
    expect(view(page).querySelectorAll('#quick-favorites-panel li')).toHaveLength(1);

    star(page, 'Arroz', 1).click();
    await until(page, () => foldCount(page, 'Favoritos') === 'Favoritos0 ítems');
    expect((await db().foods.get('arroz'))?.favorite).toBe(false);
    expect(star(page, 'Arroz').getAttribute('aria-pressed')).toBe('false');
    expect(buttonByLabel(page, 'Agregar Arroz (150 g · 195 kcal)')).toBeDefined();
  });
});
