import { click, openCatalog, view } from '../pages/catalog.testing';
import { heavyMeal, seedSettings, seedWeight, targetRows } from './day-targets.testing';
import { seedBurned, seedMeal, setupSection, today, yesterday, previousDay } from './nutrition-section.testing';
import { db, text } from './nutrition-section.quick.testing';

// Metas de la persona de prueba (80 kg): 2759 kcal · P 144 g · C 373 g · G 77 g.
const day = { grams: 100, kcalPer100g: 1700, proteinPer100g: 118, carbsPer100g: 143, fatPer100g: 80 };

const extras = (page: Parameters<typeof view>[0]) =>
  [...view(page).querySelectorAll('fg-day-extras dt, fg-day-extras dd')].map((cell) => cell.textContent?.replace(/\s+/g, ' ').trim());

describe('Consumido hoy', () => {
  setupSection();

  it('shows the ring, what is left and one card per macro for a seeded day, with the burned calories and the water', async () => {
    await seedSettings();
    await seedWeight(80);
    await seedMeal(day);
    await seedBurned(today, 312);
    await db().waterEntries.bulkPut([1, 2, 3].map((n) => ({ id: `w${n}`, day: today, ml: 250, createdAt: n })));
    const page = await openCatalog('/nutrition');
    const el = view(page);

    expect(el.querySelector('#day-consumed-title')?.textContent).toBe('Consumido hoy');
    expect(targetRows(page)).toEqual([
      ['Calorías', '1.700 de 2.759 kcal', 'Faltan 1.059 kcal'],
      ['Proteína', '118 de 144 g', 'Faltan 26 g'],
      ['Carbos', '143 de 373 g', 'Faltan 230 g'],
      ['Grasa', '80 de 77 g', '+3 g de más'],
    ]);
    const ring = el.querySelectorAll('fg-kcal-card circle')[1]!;
    expect(Number(ring.getAttribute('stroke-dashoffset'))).toBeCloseTo(301.6 * (1 - 1700 / 2759), 1);
    expect(el.querySelector('fg-kcal-card strong')?.textContent).toBe('1.700');
    expect(extras(page)).toEqual(['Calorías quemadas (Health Connect)', '312 kcal', 'Agua', '750 ml']);
    const widths = [...el.querySelectorAll<HTMLElement>('fg-macro-card i')].map((bar) => parseFloat(bar.style.width));
    [(118 / 144) * 100, (143 / 373) * 100, 100].forEach((percent, index) => expect(widths[index]).toBeCloseTo(percent, 1));
  });

  it('marks the excess with an icon and text, not only color, for the ring and for a macro', async () => {
    await seedSettings();
    await seedWeight(80);
    await seedMeal(heavyMeal);
    await seedMeal({ id: 'second', ...heavyMeal });
    const page = await openCatalog('/nutrition');
    const el = view(page);

    expect(targetRows(page)[0]).toEqual(['Calorías', '3.000 de 2.759 kcal', '+241 kcal de más']);
    expect(el.querySelector('fg-kcal-card [data-part="balance"] svg')).not.toBeNull();
    expect(el.querySelectorAll('fg-kcal-card circle')[1]?.getAttribute('stroke-dashoffset')).toBe('0');
    const protein = [...el.querySelectorAll('fg-macro-card')].find((card) => card.textContent?.includes('Proteína'))!;
    expect(protein.querySelector('[data-part="balance"]')?.textContent?.trim()).toBe('+156 g de más');
    expect(protein.querySelector('svg')).not.toBeNull();
    const carbs = [...el.querySelectorAll('fg-macro-card')].find((card) => card.textContent?.includes('Carbos'))!;
    expect(carbs.querySelector('svg')).toBeNull();
  });

  it('names the section after the day shown and still shows the totals, burned and water without goals', async () => {
    await seedMeal({ day: yesterday });
    await seedBurned(yesterday, 2210);
    await db().waterEntries.put({ id: 'w1', day: yesterday, ml: 250, createdAt: 1 });
    const page = await openCatalog('/nutrition');
    expect(view(page).querySelector('#day-consumed-title')?.textContent).toBe('Consumido hoy');
    await click(page, previousDay);
    expect(view(page).querySelector('#day-consumed-title')?.textContent).toBe('Consumido ayer');
    expect(view(page).querySelector('fg-day-targets p.font-mono')?.textContent).toBe('195 kcal · P 4,1 g · C 42 g · G 0,5 g');
    expect(extras(page)).toEqual(['Calorías quemadas (Health Connect)', '2.210 kcal', 'Agua', '250 ml']);
    expect(text(page)).toContain('Configurá tus metas para ver cuánto te falta.');
  });
});
