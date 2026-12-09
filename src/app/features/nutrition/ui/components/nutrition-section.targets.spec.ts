import { click, openCatalog, view } from '../pages/catalog.testing';
import { heavyMeal, seedSettings, seedWeight, targetRows, targetsBlock } from './day-targets.testing';
import { nextDay, openSection, previousDay, seedMeal, setupSection } from './nutrition-section.testing';

const link = (page: Parameters<typeof targetsBlock>[0], name: string) =>
  [...targetsBlock(page).querySelectorAll('a')].find((a) => a.textContent?.trim() === name);

describe('Comidas: consumido / meta / falta', () => {
  setupSection();

  it('shows consumed, target and remaining per metric, with the excess instead of a negative', async () => {
    await seedSettings();
    await seedWeight(80);
    await seedMeal(heavyMeal);
    const page = await openSection();

    expect(targetRows(page)).toEqual([
      ['Calorías', '1.500 de 2.759 kcal', 'Faltan 1.259 kcal'],
      ['Proteína', '150 de 144 g', '+6 g de más'],
      ['Carbos', '42 de 373 g', 'Faltan 331 g'],
      ['Grasa', '15 de 77 g', 'Faltan 62 g'],
    ]);
    expect(view(page).textContent).not.toContain('-');
  });

  it('uses the manual override as the target and says the goal is met when nothing is left', async () => {
    await seedSettings({ kcalOverride: 1500, proteinOverrideG: 140 });
    await seedWeight(80);
    await seedMeal(heavyMeal);
    const rows = targetRows(await openSection());

    expect(rows[0]).toEqual(['Calorías', '1.500 de 1.500 kcal', 'Meta cumplida']);
    expect(rows[1]).toEqual(['Proteína', '150 de 140 g', '+10 g de más']);
  });

  it('shows the kcal excess as «+120 kcal de más»', async () => {
    await seedSettings({ kcalOverride: 1500 });
    await seedWeight(80);
    await seedMeal(heavyMeal);
    await seedMeal({ ...heavyMeal, id: 'extra', grams: 12 });

    expect(targetRows(await openSection())[0]).toEqual(['Calorías', '1.620 de 1.500 kcal', '+120 kcal de más']);
  });

  it('keeps today\'s target while moving between days, and keeps the existing consumed total', async () => {
    await seedSettings();
    await seedWeight(80);
    await seedMeal(heavyMeal);
    const page = await openSection();
    await click(page, previousDay);

    expect(targetRows(page)[0]).toEqual(['Calorías', '0 de 2.759 kcal', 'Faltan 2.759 kcal']);
    expect(targetRows(page).map(([, progress]) => progress)).toEqual(['0 de 2.759 kcal', '0 de 144 g', '0 de 373 g', '0 de 77 g']);
    await click(page, nextDay);
    expect(targetRows(page)[0]?.[2]).toBe('Faltan 1.259 kcal');
  });

  it.each(['/nutrition', '/health'])('offers «Configurar metas» in %s when nothing was configured', async (url) => {
    const page = await openCatalog(url);

    expect(targetRows(page)).toEqual([]);
    expect(targetsBlock(page).textContent).toContain('Configurá tus metas para ver cuánto te falta.');
    expect(link(page, 'Configurar metas')?.getAttribute('href')).toBe('/nutrition/goals');
  });

  it('asks to register the weight when there is none', async () => {
    await seedSettings();
    const page = await openCatalog('/nutrition');

    expect(targetRows(page)).toEqual([]);
    expect(targetsBlock(page).textContent).toContain('Registrá tu peso para ver cuánto te falta.');
    expect(link(page, 'Registrar mi peso')?.getAttribute('href')).toBe('/health/body/new');
  });

  it('links to fix the goals when the saved profile cannot be calculated', async () => {
    await seedSettings({ heightCm: 20 });
    await seedWeight(80);
    const page = await openCatalog('/nutrition');

    expect(targetRows(page)).toEqual([]);
    expect(targetsBlock(page).textContent).toContain('Revisá tus datos para ver cuánto te falta.');
    expect(link(page, 'Corregir metas')?.getAttribute('href')).toBe('/nutrition/goals');
  });
});
