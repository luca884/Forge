import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/db-reset';
import { seedBodyEntries, seedFoods, seedHealthDays, seedMealEntries } from '../fixtures/seed';
import { dateStr, FIXED_NOW, seedVisualData, type SeedOptions } from './visual-data';

/**
 * Visual journey: one screenshot per screen, in light and dark.
 *
 * Baselines are generated inside the Playwright Docker image (see
 * `npm run e2e:visual:update`) so font rasterisation is identical across
 * machines. Captures cover the viewport only (390x844, Pixel 5 emulation).
 *
 * Time is pinned to FIXED_NOW and the theme is written to `forge.appearance`
 * before the app boots, exactly as the inline boot script in index.html reads
 * it. Each screen waits for a landmark that proves real data rendered, so a
 * baseline can never silently capture a spinner or an empty state.
 */

type Theme = 'light' | 'dark';

interface Screen {
  /** Baseline file stem, e.g. `hoy` -> `hoy-light.png`. */
  readonly name: string;
  readonly seed?: SeedOptions;
  /** Navigates from the booted, seeded app to the screen and waits for its landmark. */
  readonly open: (page: Page) => Promise<void>;
}

const THEMES: readonly Theme[] = ['light', 'dark'];

/**
 * Scroll back after bringing the Cuerpo card to the top: the sticky page header is about 105 px tall,
 * plus about 35 px of breathing room so the card's top border and padding show above its title.
 */
const BODY_CARD_SCROLL_OFFSET_PX = 140;

/**
 * Scroll the section whose title is `titleSelector` to just below the sticky page header and check the
 * whole card is clear of it.
 */
async function scrollSectionBelowHeader(page: Page, titleSelector: string, cardSelector: string): Promise<void> {
  await page.locator(titleSelector).evaluate((el, offset) => {
    el.scrollIntoView({ block: 'start' });
    let scroller = el.parentElement;
    const scrolls = (node: HTMLElement) =>
      ['auto', 'scroll'].includes(getComputedStyle(node).overflowY) && node.scrollHeight > node.clientHeight;
    while (scroller && !scrolls(scroller)) scroller = scroller.parentElement;
    (scroller ?? document.scrollingElement)?.scrollBy(0, -offset);
  }, BODY_CARD_SCROLL_OFFSET_PX);
  const header = await page.locator('fg-page-header').boundingBox();
  const card = await page.locator(cardSelector).first().boundingBox();
  expect(card!.y).toBeGreaterThanOrEqual(header!.y + header!.height);
}

/** Two foods and three meals of today, so the Comidas section and the forms have something to show. */
async function seedNutrition(page: Page): Promise<void> {
  const today = await page.evaluate(() => {
    const pad = (v: number): string => String(v).padStart(2, '0');
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  });
  const rice = { id: 'food-arroz', name: 'Arroz blanco cocido', nameKey: 'arroz blanco cocido', kcalPer100g: 130, proteinPer100g: 2.7, carbsPer100g: 28, fatPer100g: 0.3, updatedAt: 1 };
  const chicken = { id: 'food-pollo', name: 'Pechuga de pollo', nameKey: 'pechuga de pollo', kcalPer100g: 165, proteinPer100g: 31, carbsPer100g: 0, fatPer100g: 3.6, updatedAt: 2 };
  await seedFoods(page, [rice, chicken]);
  const meal = (id: string, kind: 'breakfast' | 'lunch' | 'dinner', food: typeof rice, grams: number, at: number) => ({
    id, day: today, meal: kind, foodId: food.id, foodName: food.name, grams, kcalPer100g: food.kcalPer100g,
    proteinPer100g: food.proteinPer100g, carbsPer100g: food.carbsPer100g, fatPer100g: food.fatPer100g, updatedAt: at,
  });
  await seedMealEntries(page, [
    meal('meal-1', 'breakfast', rice, 80, 1),
    meal('meal-2', 'lunch', chicken, 150, 2),
    meal('meal-3', 'lunch', rice, 200, 3),
  ]);
}

/** Salud with ten days of health data and a week of weight and tape measurements. */
async function openHealthWithData(page: Page): Promise<void> {
  // The clock is fixed, so "today" is the same day in every run.
  const ids = await page.evaluate(() => {
    const pad = (v: number): string => String(v).padStart(2, '0');
    const now = new Date();
    return Array.from({ length: 10 }, (_, back) => {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back);
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    });
  });
  const steps = [8123, 6400, 9100, 5200, 10400, 7300, null, 8800, 6900, 7700];
  const heartRate = [72, 70, 75, 68, 74, 71, null, 73, 69, 72];
  const oxygen = [97, 96, 98, 95, 97, 96, null, 97, 98, 96];
  await seedHealthDays(
    page,
    ids.map((id, i) => ({
      id,
      steps: steps[i] ?? null,
      distanceMeters: steps[i] == null ? null : steps[i]! * 0.75,
      caloriesKcal: steps[i] == null ? null : 2000 + i * 25,
      heartRate: heartRate[i] == null ? null : { avg: heartRate[i]!, min: 51, max: 130, samples: 96 },
      oxygenSaturation: oxygen[i] == null ? null : { avg: oxygen[i]!, min: 94, max: 99, samples: 12 },
      syncedAt: 1,
    })),
  );
  const weights = [82.4, null, 82.9, null, 83.1, null, 83.4];
  const waist = [84, null, null, null, 85, null, 85.5];
  await seedBodyEntries(
    page,
    ids.slice(0, 7).flatMap((id, i) =>
      weights[i] == null && waist[i] == null
        ? []
        : [{ id, weightKg: weights[i] ?? null, waistCm: waist[i] ?? null, hipCm: null, chestCm: null, armCm: null, thighCm: null, calfCm: i === 0 ? 38 : null, updatedAt: 1 }],
    ),
  );
  await page.goto('/health');
  await expect(page.getByRole('heading', { name: 'Salud', level: 1, exact: true })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Pasos por día, últimos 7 días' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Peso por día, últimos 7 días' })).toBeVisible();
}

async function openDiary(page: Page, path: '/' | '/history'): Promise<void> {
  await seedNutrition(page);
  await seedBodyEntries(page, [{
    id: dateStr(0), weightKg: 82.4, waistCm: null, hipCm: null, chestCm: null,
    armCm: null, thighCm: null, calfCm: null, updatedAt: FIXED_NOW.getTime(),
  }]);
  await page.goto(path);
  const heading = path === '/' ? 'Inicio' : 'Historial';
  await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: heading })).toHaveAttribute('aria-current', 'page');
  if (path === '/') {
    await expect(page.getByRole('navigation', { name: 'Áreas' }).getByRole('link')).toHaveCount(4);
  }
  const diary = page.getByRole('region', { name: path === '/' ? 'Diario de hoy' : 'Historial' });
  await expect(diary.getByRole('link', { name: /Desayuno.*Arroz blanco cocido/ })).toBeVisible();
  await expect(diary.getByRole('link', { name: /Registro corporal/ })).toBeVisible();
  await expect(diary.getByRole('link', { name: /Sesión de entrenamiento/ }).first()).toBeVisible();
}

async function openMealFoodPicker(page: Page) {
  await seedNutrition(page);
  await page.goto('/nutrition/meals/new');
  await page.getByRole('button', { name: 'Elegir alimento', exact: true }).click();
  return page.getByRole('dialog', { name: 'Elegir alimento', exact: true });
}

const SCREENS: readonly Screen[] = [
  { name: 'inicio', open: (page) => openDiary(page, '/') },
  { name: 'historial', open: (page) => openDiary(page, '/history') },
  {
    name: 'hoy',
    open: async (page) => {
      await page.goto('/training');
      await expect(page.locator('[data-routine-card]')).toContainText('Torso / Pierna');
      await expect(page.locator('[data-days-list]')).toBeVisible();
    },
  },
  {
    name: 'primer-uso',
    // A new install: no routines at all, so Hoy shows Primer uso instead of "Sin rutina activa".
    seed: { empty: true },
    open: async (page) => {
      await page.goto('/training');
      await expect(page.getByRole('heading', { name: 'Empezá en 3 pasos' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Usar plantilla Push / Pull / Piernas' })).toBeVisible();
      // Step 1 shows the preferred unit (kg while no profile is saved).
      await expect(page.getByText('kg · listo')).toBeVisible();
    },
  },
  {
    name: 'sesion',
    seed: { activeSession: true },
    open: async (page) => {
      await page.goto('/training/session');
      await expect(page.getByText(/3 de \d+ series/)).toBeVisible();
    },
  },
  {
    name: 'resumen',
    seed: { activeSession: true },
    open: async (page) => {
      await page.goto('/training/session');
      await expect(page.getByText(/3 de \d+ series/)).toBeVisible();
      await page.getByRole('button', { name: 'Terminar sesión' }).click();
      await page.getByRole('button', { name: 'Sí, terminar' }).click();
      await expect(page).toHaveURL(/\/training\/session\/summary$/);
      await expect(page.getByText('Sesión terminada')).toBeVisible();
      await expect(page.getByText('Sentadilla').first()).toBeVisible();
    },
  },
  {
    name: 'rutinas',
    open: async (page) => {
      await page.goto('/routines');
      await expect(page.getByRole('button', { name: /Abrir rutina Torso \/ Pierna/ })).toBeVisible();
      await expect(page.getByRole('button', { name: /Abrir rutina Full body/ })).toBeVisible();
      // La tabla de días de la activa se carga aparte: esperarla evita capturar la tarjeta a medias.
      await expect(page.getByRole('button', { name: 'Editar día Pierna B' })).toBeVisible();
    },
  },
  {
    name: 'editor-dia',
    open: async (page) => {
      await page.goto('/routines/rt-torso-pierna/days/day-pierna-a');
      await expect(page.getByRole('heading', { name: 'Editar día' })).toBeVisible();
      await expect(page.getByText('Sentadilla', { exact: true })).toBeVisible();
      await expect(page.getByText('Prensa de piernas', { exact: true })).toBeVisible();
      // El nombre de la rutina en el botón de volver se carga aparte.
      await expect(page.getByRole('button', { name: 'Volver' })).toContainText('Torso / Pierna');
    },
  },
  {
    name: 'biblioteca',
    open: async (page) => {
      await page.goto('/routines/rt-torso-pierna/days/day-torso-b/pick-exercise');
      await expect(page.getByRole('button', { name: 'Seleccionar Sentadilla' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Seleccionar Curl femoral' })).toBeVisible();
      // El contexto del día (título y "En el día") se carga aparte: esperarlo evita capturar a medias.
      await expect(page.getByRole('heading', { name: 'Agregar a Torso B' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Dominadas, en el día' })).toBeVisible();
    },
  },
  {
    name: 'progreso',
    open: async (page) => {
      await page.goto('/progress');
      await expect(page.getByRole('heading', { name: 'Récords personales' })).toBeVisible();
      await expect(page.getByText('Sentadilla').first()).toBeVisible();
    },
  },
  {
    name: 'historial-ejercicio',
    open: async (page) => {
      await page.goto('/progress/exercise/ex-sentadilla');
      await expect(page.getByRole('heading', { name: 'Sentadilla' })).toBeVisible();
      await expect(page.locator('fg-exercise-history-chart canvas')).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Historial' })).toBeVisible();
    },
  },
  { name: 'salud', open: openHealthWithData },
  {
    name: 'registro-corporal',
    open: async (page) => {
      await page.goto('/health/body/new');
      await expect(page.getByRole('heading', { name: 'Nuevo registro', level: 1 })).toBeVisible();
      await expect(page.getByLabel('Gemelo')).toBeVisible();
    },
  },
  {
    // The Cuerpo section sits below the fold of `salud`: same data, scrolled to it.
    name: 'salud-cuerpo',
    open: async (page) => {
      await openHealthWithData(page);
      await scrollSectionBelowHeader(page, '#body-title', 'fg-body-section fg-card');
    },
  },
  {
    name: 'salud-comidas',
    open: async (page) => {
      await seedNutrition(page);
      await openHealthWithData(page);
      // Los momentos arrancan plegados según la hora: se despliegan todos para que la captura no dependa del reloj.
      await page.locator('fg-nutrition-section').getByRole('button', { name: 'Expandir todo' }).click();
      await expect(page.getByText('Arroz blanco cocido · 80 g · 104 kcal')).toBeVisible();
      // El tablero ya no envuelve la sección en un fg-card: se alinea la sección misma.
      await scrollSectionBelowHeader(page, '#nutrition-title', 'fg-nutrition-section');
    },
  },
  {
    name: 'registrar-comida',
    open: async (page) => {
      const picker = await openMealFoodPicker(page);
      await picker.getByRole('button', { name: 'Arroz blanco cocido 130 kcal', exact: true }).click();
      await page.getByLabel('Gramos').fill('50');
      await expect(page.getByText('Aporta: 65 kcal · P 1,4 g · C 14 g · G 0,2 g')).toBeVisible();
    },
  },
  {
    name: 'elegir-alimento',
    open: async (page) => {
      const picker = await openMealFoodPicker(page);
      await expect(picker.getByRole('button', { name: 'Arroz blanco cocido 130 kcal', exact: true })).toBeVisible();
      await expect(picker.getByRole('button', { name: 'Pechuga de pollo 165 kcal', exact: true })).toBeVisible();
    },
  },
  {
    name: 'alimentos',
    open: async (page) => {
      await seedNutrition(page);
      await page.goto('/nutrition/foods');
      await expect(page.getByText('165 kcal · P 31 g · C 0 g · G 3,6 g cada 100 g')).toBeVisible();
    },
  },
  {
    name: 'perfil',
    open: async (page) => {
      await page.goto('/profile');
      await expect(
        page.getByRole('radiogroup', { name: 'Unidad de peso' }).getByRole('radio', { name: 'kg' }),
      ).toHaveAttribute('aria-checked', 'true');
    },
  },
];

async function waitForRender(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle');
  // Web fonts must be decoded before the capture or glyph metrics differ.
  await page.evaluate(() => document.fonts.ready);
}

for (const theme of THEMES) {
  test.describe(`Capturas — ${theme}`, () => {
    for (const screen of SCREENS) {
      test(`${screen.name}`, async ({ page }) => {
        await page.clock.setFixedTime(FIXED_NOW);
        await page.addInitScript((value: string) => {
          localStorage.setItem('forge.appearance', value);
        }, JSON.stringify({ theme }));

        // Boot Angular + Dexie so the seed helpers find the schema.
        await page.goto('/');
        await page.waitForLoadState('networkidle');
        await seedVisualData(page, screen.seed);

        await screen.open(page);
        await waitForRender(page);

        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        await expect(page).toHaveScreenshot(`${screen.name}-${theme}.png`);
      });
    }
  });
}
