import { TestBed } from '@angular/core/testing';
import { ForgeDatabaseService } from '@core/db/forge-database.service';
import { DexieFoodRepository } from '../../data/dexie-food.repository';
import { until } from '../components/nutrition-section.quick.testing';
import { click, openCatalog, rice, riceSummary, rows, seedCatalog, setupCatalog, view } from './catalog.testing';
import { chicken, ricePlate, seedPlates } from './plates.testing';

const db = () => TestBed.inject(ForgeDatabaseService);
const star = (page: Parameters<typeof view>[0], name: string) => view(page).querySelector<HTMLButtonElement>(`button[aria-label="Favorito: ${name}"]`)!;

const pressed = (page: Parameters<typeof view>[0], name: string) => star(page, name).getAttribute('aria-pressed');

describe('Estrellas de favorito', () => {
  setupCatalog();

  it('Mis alimentos: the star is a pressed-state button that marks and unmarks the food without touching the row', async () => {
    await seedCatalog(rice);
    const page = await openCatalog('/nutrition/foods');
    expect(star(page, 'Arroz').tagName).toBe('BUTTON');
    expect(star(page, 'Arroz').getAttribute('aria-pressed')).toBe('false');
    await click(page, 'Favorito: Arroz');
    await until(page, () => pressed(page, 'Arroz') === 'true');
    expect((await db().foods.get('arroz'))?.favorite).toBe(true);
    expect(rows(page)).toEqual([`Arroz ${riceSummary}`]);
    await click(page, 'Favorito: Arroz');
    await until(page, () => pressed(page, 'Arroz') === 'false');
    expect((await db().foods.get('arroz'))?.favorite).toBe(false);
  });

  it('Mis alimentos: shows a stored favorite pressed and an alert, with the state unchanged, when the change fails', async () => {
    await seedCatalog({ ...rice, favorite: true });
    const page = await openCatalog('/nutrition/foods');
    expect(star(page, 'Arroz').getAttribute('aria-pressed')).toBe('true');
    jest.spyOn(DexieFoodRepository.prototype, 'setFavorite').mockResolvedValue(false);
    await click(page, 'Favorito: Arroz');
    await until(page, () => view(page).querySelector('[role="alert"]') !== null);
    expect(view(page).querySelector('[role="alert"]')?.textContent?.trim()).toBe('No se pudo cambiar el favorito.');
    expect(star(page, 'Arroz').getAttribute('aria-pressed')).toBe('true');
  });

  it('Mis platos: the star marks and unmarks the plate and the row stays the same', async () => {
    await seedCatalog(rice, chicken);
    await seedPlates(ricePlate());
    const page = await openCatalog('/nutrition/plates');
    const row = rows(page);
    expect(star(page, 'Arroz con pollo').getAttribute('aria-pressed')).toBe('false');
    await click(page, 'Favorito: Arroz con pollo');
    await until(page, () => pressed(page, 'Arroz con pollo') === 'true');
    expect((await db().savedPlates.get('p1'))?.favorite).toBe(true);
    expect(rows(page)).toEqual(row);
    await click(page, 'Favorito: Arroz con pollo');
    await until(page, () => pressed(page, 'Arroz con pollo') === 'false');
    expect((await db().savedPlates.get('p1'))?.favorite).toBe(false);
  });
});
