import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/db-reset';

async function boot(page: Page): Promise<void> {
  // Navigate first: Angular opens the database before anything else touches it.
  await page.goto('/');
  await page.waitForLoadState('networkidle');
}

async function createFood(page: Page, name: string, values: [string, string, string, string]): Promise<void> {
  await page.goto('/nutrition/foods/new');
  await page.getByLabel('Nombre').fill(name);
  await page.getByLabel('Calorías (kcal)').fill(values[0]);
  await page.getByLabel('Proteína (g)').fill(values[1]);
  await page.getByLabel('Carbohidratos (g)').fill(values[2]);
  await page.getByLabel('Grasas (g)').fill(values[3]);
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page).toHaveURL(/\/nutrition\/foods$/);
}

async function exportBackup(page: Page): Promise<{
  version: number;
  data: { foods: Record<string, unknown>[]; mealEntries: Record<string, unknown>[] };
}> {
  await page.goto('/profile');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exportar respaldo (JSON)' }).click(),
  ]);
  return JSON.parse(await readFile((await download.path())!, 'utf-8'));
}

const meals = (page: Page) => page.locator('fg-nutrition-section');

/** Los momentos arrancan plegados salvo el sugerido por la hora: se abren todos para leer sus filas. */
async function expandMoments(page: Page): Promise<void> {
  const toggle = meals(page).getByRole('button', { name: /^(Expandir|Contraer) todo$/ });
  await expect(toggle).toBeVisible();
  if ((await toggle.textContent())?.trim() === 'Expandir todo') await toggle.click();
}
const chosenFood = (page: Page) => page.locator('fg-food-picker').getByRole('status');

const barcode = (page: Page) => page.getByLabel('Código de barras');

async function openFoodPicker(page: Page) {
  await page.getByRole('button', { name: 'Elegir alimento', exact: true }).click();
  return page.getByRole('dialog', { name: 'Elegir alimento' });
}

async function chooseFood(page: Page, name: string): Promise<void> {
  const sheet = await openFoodPicker(page);
  await sheet.getByRole('button', { name }).click();
}

async function startNewFood(page: Page): Promise<void> {
  const sheet = await openFoodPicker(page);
  await sheet.getByRole('button', { name: 'No lo encuentro: cargar alimento nuevo' }).click();
}

test.describe('J27 — Comidas por gramos', () => {
  test('J27.1 — carga un alimento y registra 50 g desde Salud con el cálculo por gramos', async ({ page }) => {
    await boot(page);
    await page.goto('/nutrition/foods');
    await expect(page.getByText('Todavía no cargaste alimentos.')).toBeVisible();

    await createFood(page, 'Arroz blanco cocido', ['130', '2,7', '28', '0,3']);
    await expect(page.getByText('Arroz blanco cocido')).toBeVisible();
    await expect(page.getByText('130 kcal · P 2,7 g · C 28 g · G 0,3 g cada 100 g')).toBeVisible();

    await page.goto('/health');
    await expect(meals(page).getByText('Todavía no cargaste comidas este día.')).toBeVisible();
    await meals(page).getByRole('button', { name: 'Agregar comida' }).click();
    await expect(page).toHaveURL('/nutrition/meals/new');

    const sheet = await openFoodPicker(page);
    await expect(sheet.getByRole('button', { name: 'Cerrar selector' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(sheet).not.toBeVisible();
    await expect(page.getByRole('button', { name: 'Elegir alimento', exact: true })).toBeFocused();
    await openFoodPicker(page);
    await page.mouse.click(10, 10);
    await expect(sheet).not.toBeVisible();
    await openFoodPicker(page);
    await sheet.getByLabel('Buscar alimentos').fill('ARROZ');
    await sheet.getByRole('button', { name: 'Arroz blanco cocido 130 kcal' }).click();
    await expect(sheet).not.toBeVisible();
    await expect(page.getByRole('button', { name: 'Cambiar alimento' })).toBeFocused();
    await expect(chosenFood(page).getByText('130 kcal · P 2,7 g · C 28 g · G 0,3 g cada 100 g')).toBeVisible();
    await page.getByLabel('Momento').selectOption({ label: 'Almuerzo' });
    await page.getByLabel('Gramos').fill('50');
    await expect(page.getByText('Aporta: 65 kcal · P 1,4 g · C 14 g · G 0,2 g')).toBeVisible();
    await page.getByRole('button', { name: 'Guardar' }).click();

    await expect(page).toHaveURL('/nutrition');
    await expandMoments(page);
    await expect(meals(page).getByRole('button', { name: /^Almuerzo/ })).toHaveAttribute('aria-expanded', 'true');
    await expect(meals(page).getByText('Arroz blanco cocido · 50 g · 65 kcal')).toBeVisible();
    await expect(meals(page).getByText('65 kcal · P 1,4 g · C 14 g · G 0,2 g', { exact: true })).toBeVisible();
  });

  test('J27.2 — si el alimento no está lo carga ahí mismo, y un nombre repetido no registra nada', async ({ page }) => {
    await boot(page);
    await page.goto('/nutrition/meals/new');
    await startNewFood(page);
    await page.getByLabel('Nombre').fill('Pollo');
    await page.getByLabel('Calorías (kcal)').fill('165');
    await page.getByLabel('Proteína (g)').fill('31');
    await page.getByLabel('Carbohidratos (g)').fill('0');
    await page.getByLabel('Grasas (g)').fill('3,6');
    await page.getByLabel('Gramos').fill('100');
    await expect(page.getByText('Aporta: 165 kcal · P 31 g · C 0 g · G 3,6 g')).toBeVisible();
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page).toHaveURL('/nutrition');
    await expandMoments(page);
    await expect(meals(page).getByText('Pollo · 100 g · 165 kcal')).toBeVisible();

    await page.goto('/nutrition/meals/new');
    await startNewFood(page);
    await page.getByLabel('Nombre').fill('  pOLLO ');
    await page.getByLabel('Calorías (kcal)').fill('100');
    await page.getByLabel('Proteína (g)').fill('10');
    await page.getByLabel('Carbohidratos (g)').fill('0');
    await page.getByLabel('Grasas (g)').fill('1');
    await page.getByLabel('Gramos').fill('50');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByRole('alert')).toHaveText('Ya tenés un alimento con ese nombre.');
    await expect(page).toHaveURL(/\/nutrition\/meals\/new$/);

    const backup = await exportBackup(page);
    expect(backup.data.foods).toHaveLength(1);
    expect(backup.data.mealEntries).toHaveLength(1);
  });

  test('J27.3 — corregir un alimento no cambia las comidas ya cargadas, y todo viaja en el respaldo (versión 7)', async ({ page }) => {
    await boot(page);
    await createFood(page, 'Arroz', ['130', '2,7', '28', '0,3']);
    await page.goto('/nutrition/meals/new');
    await chooseFood(page, 'Arroz');
    await page.getByLabel('Gramos').fill('100');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expandMoments(page);
    await expect(meals(page).getByText('Arroz · 100 g · 130 kcal')).toBeVisible();

    await page.goto('/nutrition/foods');
    await page.getByText('Arroz', { exact: true }).click();
    await page.getByLabel('Calorías (kcal)').fill('200');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('200 kcal · P 2,7 g · C 28 g · G 0,3 g cada 100 g')).toBeVisible();

    await page.goto('/health');
    await expandMoments(page);
    await expect(meals(page).getByText('Arroz · 100 g · 130 kcal')).toBeVisible();

    await meals(page).getByRole('button', { name: 'Día anterior' }).click();
    await expect(meals(page).getByRole('group', { name: 'Cambiar de día' }).getByText('Ayer')).toBeVisible();
    await expect(meals(page).getByText('Todavía no cargaste comidas este día.')).toBeVisible();
    await meals(page).getByRole('button', { name: 'Día siguiente' }).click();
    await expect(meals(page).getByRole('button', { name: 'Día siguiente' })).toBeDisabled();

    const backup = await exportBackup(page);
    expect(backup.version).toBe(10);
    expect(backup.data.foods).toMatchObject([{ name: 'Arroz', kcalPer100g: 200 }]);
    expect(backup.data.mealEntries).toMatchObject([{ foodName: 'Arroz', grams: 100, kcalPer100g: 130 }]);
  });
});

test.describe('J28 — Porciones del envase', () => {
  test('al pasar a gramos, escribir una cantidad reemplaza la porción seleccionada', async ({ page }) => {
    await boot(page);
    await page.goto('/nutrition/foods/new');
    await page.getByLabel('Nombre').fill('Ketchup');
    await page.getByLabel('Porción del envase (g)').fill('12');
    await page.getByLabel('Calorías (kcal)').fill('133,333333333333');
    await page.getByLabel('Proteína (g)').fill('0');
    await page.getByLabel('Carbohidratos (g)').fill('30');
    await page.getByLabel('Grasas (g)').fill('0');
    await page.getByRole('button', { name: 'Guardar' }).click();
    const summary = '133,3 kcal · P 0 g · C 30 g · G 0 g cada 100 g';
    await expect(page.getByText(summary)).toBeVisible();

    await page.goto('/nutrition/meals/new');
    await chooseFood(page, 'Ketchup');
    await expect(chosenFood(page).getByText('Ketchup', { exact: true })).toBeVisible();
    await expect(chosenFood(page)).not.toContainText('cada 100 g');
    await page.getByRole('button', { name: 'Gramos', exact: true }).click();
    const grams = page.getByLabel('Gramos', { exact: true });
    await expect(grams).toBeFocused();
    await expect(chosenFood(page)).not.toContainText('cada 100 g');
    await page.keyboard.type('50');
    await expect(grams).toHaveValue('50');
    await page.getByRole('button', { name: 'Guardar' }).click();

    await expect(page).toHaveURL('/nutrition');
    await expandMoments(page);
    await meals(page).getByRole('link', { name: 'Ketchup · 50 g · 66,7 kcal' }).click();
    await expect(page.getByText(summary)).toBeVisible();
    await expect(grams).toHaveValue('50');
  });

  test('J28.1 — carga los valores como los imprime el envase y registra media porción', async ({ page }) => {
    await boot(page);
    await page.goto('/nutrition/foods/new');
    await page.getByLabel('Nombre').fill('Galletitas de agua');
    await page.getByLabel('Porción del envase (g)').fill('30');
    await page.getByLabel('Medida casera').fill('2 galletitas');
    await page.getByRole('button', { name: 'Por porción' }).click();
    await expect(page.getByText('Valores por porción (30 g)')).toBeVisible();

    await page.getByLabel('Calorías (kcal)').fill('100');
    await page.getByLabel('Proteína (g)').fill('10');
    await page.getByLabel('Carbohidratos (g)').fill('18');
    await page.getByLabel('Grasas (g)').fill('2');
    await expect(page.getByText('Equivale a 333,3 kcal · P 33,3 g · C 60 g · G 6,7 g cada 100 g')).toBeVisible();
    await page.getByRole('button', { name: 'Guardar' }).click();

    await expect(page).toHaveURL(/\/nutrition\/foods$/);
    await expect(page.getByText('333,3 kcal · P 33,3 g · C 60 g · G 6,7 g cada 100 g')).toBeVisible();

    await page.goto('/nutrition/meals/new');
    await chooseFood(page, 'Galletitas de agua');
    await expect(page.getByText('Porción del envase: 2 galletitas · 30 g')).toBeVisible();
    await expect(page.getByLabel('Porciones', { exact: true })).toHaveValue('1');
    await expect(page.getByText('Aporta: 100 kcal · P 10 g · C 18 g · G 2 g')).toBeVisible();

    await page.getByLabel('Porciones', { exact: true }).fill('0,5');
    await expect(page.getByText('Aporta: 50 kcal · P 5 g · C 9 g · G 1 g')).toBeVisible();
    await page.getByRole('button', { name: 'Gramos', exact: true }).click();
    await expect(page.getByLabel('Gramos', { exact: true })).toHaveValue('15');

    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page).toHaveURL('/nutrition');
    await expandMoments(page);
    await expect(meals(page).getByText('Galletitas de agua · 15 g · 50 kcal')).toBeVisible();
  });
});

const foundProduct = {
  status: 1,
  product: {
    product_name: 'Galletitas de agua',
    brands: 'Vento',
    serving_quantity: 30,
    serving_size: '2 galletitas (30 g)',
    nutriments: { 'energy-kcal_100g': 420, proteins_100g: 9.5, carbohydrates_100g: 72, fat_100g: 12 },
  },
};

const GTIN = '7790895000782';

/** El proveedor, respondido acá: la prueba nunca sale a internet ni le manda nada a nadie. */
async function answerProduct(page: Page, onRequest: () => void = () => undefined): Promise<void> {
  await page.route('https://world.openfoodfacts.org/**', async (route) => {
    onRequest();
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify(foundProduct),
    });
  });
}

test.describe('J29 — El código de barras del envase', () => {
  test('J29.1 — el código abre un borrador editable, no se guarda hasta Guardar y después ya es local', async ({ page }) => {
    await boot(page);
    let lookups = 0;
    await answerProduct(page, () => {
      lookups += 1;
    });

    await page.goto('/nutrition/foods');
    await expect(page.getByText('Todavía no cargaste alimentos.')).toBeVisible();

    await page.getByLabel('Código de barras').fill(GTIN);
    await barcode(page).press('Enter');
    await expect(page).toHaveURL(/\/nutrition\/foods\/new$/);
    await expect(page.getByLabel('Nombre')).toHaveValue('Galletitas de agua (Vento)');
    await expect(page.getByLabel('Calorías (kcal)')).toHaveValue('420');
    await expect(page.getByLabel('Porción del envase (g)')).toHaveValue('30');
    await expect(page.getByText(`Código de barras: ${GTIN}`)).toBeVisible();

    // Cancelar no escribe: el borrador vive en el formulario, no en el catálogo.
    await page.getByRole('button', { name: 'Volver' }).click();
    await expect(page.getByText('Todavía no cargaste alimentos.')).toBeVisible();

    await page.getByLabel('Código de barras').fill(GTIN);
    await barcode(page).press('Enter');
    await expect(page.getByLabel('Nombre')).toHaveValue('Galletitas de agua (Vento)');
    await page.getByLabel('Nombre').fill('Galletitas Vento');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page).toHaveURL(/\/nutrition\/foods$/);
    await expect(page.getByText('420 kcal · P 9,5 g · C 72 g · G 12 g cada 100 g')).toBeVisible();

    // Ya está en el catálogo: gana lo guardado y no se vuelve a preguntar.
    await page.getByLabel('Código de barras').fill(GTIN);
    await barcode(page).press('Enter');
    await expect(page).toHaveURL(/\/nutrition\/foods\/[^/]+\/edit$/);
    await expect(page.getByLabel('Nombre')).toHaveValue('Galletitas Vento');
    expect(lookups).toBe(2);
  });

  test('J29.2 — en la comida precarga el alimento nuevo sin perder los gramos y después elige el guardado', async ({ page }) => {
    await boot(page);
    await answerProduct(page);

    await page.goto('/nutrition/meals/new');
    await page.getByLabel('Gramos', { exact: true }).fill('80');
    await page.getByLabel('Código de barras').fill(GTIN);
    await barcode(page).press('Enter');
    await expect(page.getByLabel('Nombre')).toHaveValue('Galletitas de agua (Vento)');
    await expect(page.getByLabel('Porción del envase (g)')).toHaveValue('30');
    await expect(page.getByLabel('Gramos', { exact: true })).toHaveValue('80');
    await expect(page.getByText(`Código de barras: ${GTIN}`)).toBeVisible();

    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page).toHaveURL('/nutrition');
    await expandMoments(page);
    await expect(meals(page).getByText('Galletitas de agua (Vento) · 80 g · 336 kcal')).toBeVisible();

    await page.goto('/nutrition/meals/new');
    await page.getByLabel('Código de barras').fill(GTIN);
    await barcode(page).press('Enter');
    await expect(page.getByText('Ya lo tenés en tu catálogo.')).toBeVisible();
    await expect(chosenFood(page).getByText('Galletitas de agua (Vento)', { exact: true })).toBeVisible();
    await expect(chosenFood(page)).not.toContainText('cada 100 g');
    await expect(page.getByLabel('Porciones', { exact: true })).toHaveValue('1');

    await page.goto('/nutrition/foods');
    await expect(page.locator('li a')).toHaveCount(1);
  });

  test('J29.3 — sin red lo dice con su propio mensaje y deja completar a mano con el código puesto', async ({ page }) => {
    await boot(page);
    await page.route('https://world.openfoodfacts.org/**', (route) => route.abort('failed'));

    await page.goto('/nutrition/foods');
    await page.getByLabel('Código de barras').fill(GTIN);
    await barcode(page).press('Enter');
    await expect(page.getByText('No pudimos buscar el código: no hay conexión. Cargá el alimento a mano.')).toBeVisible();
    await expect(page.getByText('Todavía no cargaste alimentos.')).toBeVisible();

    await page.getByRole('button', { name: 'Cargar el alimento a mano' }).click();
    await expect(page).toHaveURL(/\/nutrition\/foods\/new$/);
    await expect(page.getByLabel('Nombre')).toHaveValue('');
    await expect(page.getByLabel('Calorías (kcal)')).toHaveValue('');
    await expect(page.getByLabel('Medida casera')).toHaveValue('');
    await expect(page.getByText(`Código de barras: ${GTIN}`)).toBeVisible();

    await page.getByLabel('Nombre').fill('Galletitas sin marca');
    await page.getByLabel('Calorías (kcal)').fill('430');
    await page.getByLabel('Proteína (g)').fill('9');
    await page.getByLabel('Carbohidratos (g)').fill('70');
    await page.getByLabel('Grasas (g)').fill('13');
    await page.getByRole('button', { name: 'Guardar' }).click();

    await expect(page).toHaveURL(/\/nutrition\/foods$/);
    await expect(page.getByText('430 kcal · P 9 g · C 70 g · G 13 g cada 100 g')).toBeVisible();
  });
});

test.describe('J29 — Enter no guarda la comida', () => {
  test('J29.4 — Enter en el código busca y nunca envía el formulario de la comida', async ({ page }) => {
    await boot(page);
    await answerProduct(page);

    await page.goto('/nutrition/meals/new');
    // Un alimento ya elegido y con gramos: si Enter enviara el formulario, la comida se guardaría.
    await startNewFood(page);
    await page.getByLabel('Nombre').fill('Pollo');
    await page.getByLabel('Calorías (kcal)').fill('165');
    await page.getByLabel('Proteína (g)').fill('31');
    await page.getByLabel('Carbohidratos (g)').fill('0');
    await page.getByLabel('Grasas (g)').fill('3,6');
    await page.getByLabel('Gramos', { exact: true }).fill('100');

    await page.getByLabel('Código de barras').fill(GTIN);
    await page.getByLabel('Código de barras').press('Enter');

    await expect(page.getByText('Encontramos el producto en Open Food Facts. Revisá los datos y guardalo con Guardar.')).toBeVisible();
    await expect(page).toHaveURL(/\/nutrition\/meals\/new/);
    await expect(page.getByLabel('Nombre')).toHaveValue('Pollo');

    await page.goto('/health');
    await expect(meals(page).getByText('Todavía no cargaste comidas este día.')).toBeVisible();
  });
});

test.describe('J29 — el código no reemplaza sin permiso', () => {
  test('J29.5 — un código del catálogo avisa antes de reemplazar y el selector muestra el elegido', async ({ page }) => {
    await boot(page);
    await answerProduct(page);

    // El catálogo aprende el producto con su código a través de la búsqueda.
    await page.goto('/nutrition/foods');
    await page.getByLabel('Código de barras').fill(GTIN);
    await barcode(page).press('Enter');
    await expect(page.getByLabel('Nombre')).toHaveValue('Galletitas de agua (Vento)');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page).toHaveURL(/\/nutrition\/foods$/);
    await createFood(page, 'Otra cosa', ['100', '1', '2', '3']);

    // Con un alimento cargado a mano, el código no lo pisa: avisa y deja seguir con lo cargado.
    await page.goto('/nutrition/meals/new');
    await startNewFood(page);
    await page.getByLabel('Nombre').fill('Mi pollo');
    await page.getByLabel('Calorías (kcal)').fill('165');
    await page.getByLabel('Proteína (g)').fill('31');
    await page.getByLabel('Carbohidratos (g)').fill('0');
    await page.getByLabel('Grasas (g)').fill('3,6');
    await page.getByLabel('Gramos', { exact: true }).fill('100');
    await page.getByLabel('Código de barras').fill(GTIN);
    await barcode(page).press('Enter');
    await expect(page.getByText(
      'Ya estás cargando un alimento. «Galletitas de agua (Vento)» ya está en tu catálogo y lo reemplazaría.',
    )).toBeVisible();
    await expect(page.getByLabel('Nombre')).toHaveValue('Mi pollo');

    await page.getByRole('button', { name: 'Seguir con lo que cargué' }).click();
    await expect(page.getByLabel('Nombre')).toHaveValue('Mi pollo');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page).toHaveURL('/nutrition');
    await expandMoments(page);
    await expect(meals(page).getByText('Mi pollo · 100 g · 165 kcal')).toBeVisible();

    // Elegir desde el selector y después por código deja el selector mostrando el alimento del código.
    await page.goto('/nutrition/meals/new');
    await chooseFood(page, 'Otra cosa');
    await expect(page.locator('fg-food-picker p').first()).toHaveText('Otra cosa');
    await page.getByLabel('Código de barras').fill(GTIN);
    await barcode(page).press('Enter');
    await expect(page.locator('fg-food-picker p').first()).toHaveText('Galletitas de agua (Vento)');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page).toHaveURL('/nutrition');
    await expandMoments(page);
    await expect(meals(page).getByText('Galletitas de agua (Vento) · 30 g · 126 kcal')).toBeVisible();
  });
});

const birthDate = `${new Date().getFullYear() - 30}-01-01`;
// Con una meta pisada, el botón «Usar la calculada: Calorías» también nombra a Calorías.
const kcalField = (page: Page) => page.getByRole('textbox', { name: /^Calorías/ });

test.describe('J30 — Metas de nutrición', () => {
  test('J30.1 — con peso registrado calcula las metas, pisa una, guarda y sigue ahí al recargar', async ({ page }) => {
    await boot(page);
    await page.goto('/health/body/new');
    await page.getByLabel('Peso').fill('80');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page).toHaveURL(/\/health$/);

    await page.goto('/nutrition/goals');
    await expect(page.getByRole('heading', { name: 'Metas', level: 1 })).toBeVisible();
    await expect(page.getByText('Completá tus datos para ver las metas.')).toBeVisible();
    await page.getByLabel('Sexo').selectOption('male');
    await page.getByLabel('Fecha de nacimiento').fill(birthDate);
    await page.getByLabel('Altura').fill('180');
    await page.getByLabel('Nivel de actividad').selectOption('moderate');

    await expect(page.getByText('Reposo: 1780 kcal · Mantenimiento: 2759 kcal')).toBeVisible();
    for (const reference of ['2759 kcal', '144 g', '373 g', '77 g']) {
      await expect(page.getByText(`Calculada: ${reference}`)).toBeVisible();
    }
    await expect(page.getByText('Es una estimación; no reemplaza a un profesional de la salud.')).toBeVisible();

    await kcalField(page).fill('2500');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Metas guardadas.')).toBeVisible();

    await page.reload();
    await expect(kcalField(page)).toHaveValue('2500');
    await expect(page.getByLabel('Altura')).toHaveValue('180');
    await expect(page.getByLabel('Nivel de actividad')).toHaveValue('moderate');
    await expect(page.getByText('Calculada: 2759 kcal')).toBeVisible();

    await page.getByRole('button', { name: 'Usar la calculada: Calorías' }).click();
    await expect(kcalField(page)).toHaveValue('');
  });

  test('J30.2 — sin peso registrado pide registrarlo en vez de mostrar metas, y se llega desde Perfil y Comidas', async ({ page }) => {
    await boot(page);
    await page.goto('/profile');
    await page.getByRole('button', { name: 'Metas' }).click();
    await expect(page).toHaveURL(/\/nutrition\/goals$/);
    await expect(page.getByText('Registrá tu peso para calcular las metas.')).toBeVisible();
    await expect(page.getByText(/Calculada:/)).toHaveCount(0);

    await page.getByRole('link', { name: 'Registrar mi peso' }).click();
    await expect(page).toHaveURL(/\/health\/body\/new$/);

    await page.goto('/nutrition');
    await page.getByRole('link', { name: 'Metas', exact: true }).click();
    await expect(page).toHaveURL(/\/nutrition\/goals$/);
  });

  test('J30.3 — con metas configuradas y una comida cargada muestra consumido / meta / falta en Comidas y en Salud', async ({ page }) => {
    await boot(page);
    await page.goto('/nutrition');
    await expect(meals(page).getByText('Configurá tus metas para ver cuánto te falta.')).toBeVisible();
    await meals(page).getByRole('link', { name: 'Configurar metas' }).click();
    await expect(page).toHaveURL(/\/nutrition\/goals$/);

    await page.goto('/health/body/new');
    await page.getByLabel('Peso').fill('80');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page).toHaveURL(/\/health$/);
    await page.goto('/nutrition/goals');
    await page.getByLabel('Sexo').selectOption('male');
    await page.getByLabel('Fecha de nacimiento').fill(birthDate);
    await page.getByLabel('Altura').fill('180');
    await page.getByLabel('Nivel de actividad').selectOption('moderate');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Metas guardadas.')).toBeVisible();

    await page.goto('/nutrition/meals/new');
    await startNewFood(page);
    await page.getByLabel('Nombre').fill('Pollo');
    await page.getByLabel('Calorías (kcal)').fill('165');
    await page.getByLabel('Proteína (g)').fill('31');
    await page.getByLabel('Carbohidratos (g)').fill('0');
    await page.getByLabel('Grasas (g)').fill('3,6');
    await page.getByLabel('Gramos').fill('100');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page).toHaveURL('/nutrition');

    for (const url of ['/nutrition', '/health']) {
      await page.goto(url);
      const targets = meals(page).locator('fg-day-targets');
      await expect(targets.getByText('165 de 2.759 kcal')).toBeVisible();
      await expect(targets.getByText('Faltan 2.594 kcal')).toBeVisible();
      for (const [label, parts] of [['Proteína', ['31 g', 'de 144 g', 'Faltan 113 g']], ['Grasa', ['3,6 g', 'de 77 g', 'Faltan 73,4 g']]] as const) {
        for (const part of parts) await expect(targets.locator('[data-metric]', { hasText: label })).toContainText(part);
      }
    }
  });
});

const ingredientSheet = (page: Page) => page.getByRole('dialog', { name: 'Elegir alimento' });
const plateSection = (page: Page, name: string) => page.locator(`section[aria-label="Plato ${name}"]`);

async function addIngredient(page: Page, name: string, grams: string): Promise<void> {
  await page.getByRole('button', { name: 'Agregar alimento', exact: true }).click();
  await ingredientSheet(page).getByRole('button', { name }).click();
  await page.getByLabel(`Gramos de ${name}`).fill(grams);
}

test.describe('J31 — Platos guardados', () => {
  test('J31.1 — arma un plato, lo registra entero a ×1,5, lo ajusta, guarda otro como plato y borra un plato', async ({ page }) => {
    await boot(page);
    await page.goto('/health/body/new');
    await page.getByLabel('Peso').fill('80');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page).toHaveURL(/\/health$/);
    await page.goto('/nutrition/goals');
    await page.getByLabel('Sexo').selectOption('male');
    await page.getByLabel('Fecha de nacimiento').fill(birthDate);
    await page.getByLabel('Altura').fill('180');
    await page.getByLabel('Nivel de actividad').selectOption('moderate');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Metas guardadas.')).toBeVisible();
    await createFood(page, 'Fideos cocidos', ['131', '5', '25', '1,1']);
    await createFood(page, 'Pollo', ['165', '31', '0', '3,6']);

    // Armar el plato desde Mis platos.
    await page.goto('/nutrition');
    await meals(page).getByRole('link', { name: 'Mis platos' }).click();
    await expect(page).toHaveURL(/\/nutrition\/plates$/);
    await expect(page.getByText('Todavía no armaste platos.')).toBeVisible();
    await page.getByRole('button', { name: 'Nuevo plato' }).click();
    await expect(page).toHaveURL(/\/nutrition\/plates\/new$/);
    await page.getByLabel('Nombre', { exact: true }).fill('Fideos con pollo');
    await addIngredient(page, 'Fideos cocidos', '200');
    await addIngredient(page, 'Pollo', '150');
    await expect(page.getByText('Total: 509,5 kcal · P 56,5 g · C 50 g · G 7,6 g')).toBeVisible();
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page).toHaveURL(/\/nutrition\/plates$/);
    await expect(page.getByRole('link', { name: /Fideos con pollo/ })).toContainText('509,5 kcal · P 56,5 g · C 50 g · G 7,6 g');

    // Registrarlo entero a ×1,5 en el almuerzo.
    await page.goto('/nutrition');
    await expect(meals(page).locator('fg-day-targets').getByText('Faltan 2.759 kcal')).toBeVisible();
    await meals(page).getByRole('button', { name: 'Agregar comida' }).click();
    await page.getByRole('button', { name: 'Plato', exact: true }).click();
    await page.getByLabel('Momento').selectOption({ label: 'Almuerzo' });
    await page.getByLabel('Plato', { exact: true }).selectOption({ label: 'Fideos con pollo' });
    await page.getByRole('button', { name: '×1,5' }).click();
    await expect(page.getByLabel('Gramos de Fideos cocidos')).toHaveValue('300');
    await expect(page.getByLabel('Gramos de Pollo')).toHaveValue('225');
    await expect(page.getByText('Aporta: 764,3 kcal · P 84,8 g · C 75 g · G 11,4 g')).toBeVisible();
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();

    await expect(page).toHaveURL('/nutrition');
    const group = plateSection(page, 'Fideos con pollo');
    await expandMoments(page);
    await expect(group).toContainText('764,3 kcal · P 84,8 g · C 75 g · G 11,4 g');
    await expect(group.getByRole('link')).toHaveText(['Fideos cocidos · 300 g · 393 kcal', 'Pollo · 225 g · 371,3 kcal']);
    const targets = meals(page).locator('fg-day-targets');
    await expect(targets.getByText('764,3 de 2.759 kcal')).toBeVisible();
    await expect(targets.getByText('Faltan 1.994,7 kcal')).toBeVisible();
    await expect(targets.getByText('Faltan 59,2 g')).toBeVisible();

    // Cada ingrediente sigue siendo su propio registro: se edita sin tocar al otro.
    await group.getByRole('link', { name: 'Pollo · 225 g · 371,3 kcal' }).click();
    await page.getByLabel('Gramos', { exact: true }).fill('100');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page).toHaveURL('/nutrition');
    await expandMoments(page);
    await expect(group).toContainText('558 kcal · P 46 g · C 75 g · G 6,9 g');
    await expect(group.getByRole('link')).toHaveText(['Fideos cocidos · 300 g · 393 kcal', 'Pollo · 100 g · 165 kcal']);
    await expect(targets.getByText('Faltan 2.201 kcal')).toBeVisible();
    await expect(targets.getByText('Faltan 98 g')).toBeVisible();

    // Dos registros cargados a mano se guardan como plato.
    for (const [food, grams] of [['Fideos cocidos', '100'], ['Pollo', '120']] as const) {
      await page.goto('/nutrition/meals/new');
      await page.getByLabel('Momento').selectOption({ label: 'Cena' });
      await chooseFood(page, food);
      await page.getByLabel('Gramos', { exact: true }).fill(grams);
      await page.getByRole('button', { name: 'Guardar' }).click();
      await expect(page).toHaveURL('/nutrition');
    }
    await expandMoments(page);
    await meals(page).getByRole('button', { name: 'Elegir comidas' }).click();
    await meals(page).getByLabel('Elegir Fideos cocidos · 100 g').check();
    await meals(page).getByLabel('Elegir Pollo · 120 g').check();
    await meals(page).getByRole('button', { name: 'Guardar como plato (2)' }).click();
    await meals(page).getByLabel('Nombre del plato').fill('Cena rápida');
    await meals(page).getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect(meals(page).getByText('Plato «Cena rápida» guardado.')).toBeVisible();

    await page.goto('/nutrition/plates');
    await expect(page.getByRole('link', { name: /Cena rápida/ })).toContainText('329 kcal · P 42,2 g · C 25 g · G 5,4 g');

    // Borrar el plato no toca los días ya registrados.
    await page.getByRole('link', { name: /Cena rápida/ }).click();
    await page.getByRole('button', { name: 'Borrar plato' }).click();
    await expect(page.getByText('¿Borrar este plato? Las comidas ya registradas no cambian.')).toBeVisible();
    await page.getByRole('button', { name: 'Borrar', exact: true }).click();
    await expect(page).toHaveURL(/\/nutrition\/plates$/);
    await expect(page.getByRole('link', { name: /Cena rápida/ })).toHaveCount(0);
    await expect(page.getByRole('link', { name: /Fideos con pollo/ })).toHaveCount(1);
    await page.goto('/nutrition');
    await expandMoments(page);
    await expect(group).toBeVisible();
    await expect(meals(page).getByText('Fideos cocidos · 100 g · 131 kcal')).toBeVisible();
  });
});

test.describe('J32 — Tablero de Comidas', () => {
  test('J32.1 — marca un favorito, lo agrega rápido a un momento y un vaso de agua, deshace uno y ve los totales', async ({ page }) => {
    await boot(page);
    await page.goto('/health/body/new');
    await page.getByLabel('Peso').fill('80');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page).toHaveURL(/\/health$/);
    await page.goto('/nutrition/goals');
    await page.getByLabel('Sexo').selectOption('male');
    await page.getByLabel('Fecha de nacimiento').fill(birthDate);
    await page.getByLabel('Altura').fill('180');
    await page.getByLabel('Nivel de actividad').selectOption('moderate');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Metas guardadas.')).toBeVisible();
    await createFood(page, 'Avena', ['380', '13,2', '67,8', '6,5']);
    await createFood(page, 'Banana', ['89', '1,1', '22,8', '0,3']);

    // La estrella de Mis alimentos es un botón con estado.
    const star = page.getByRole('button', { name: 'Favorito: Avena' });
    await expect(star).toHaveAttribute('aria-pressed', 'false');
    await star.click();
    await expect(star).toHaveAttribute('aria-pressed', 'true');

    await page.goto('/nutrition');
    const kcal = meals(page).locator('fg-kcal-card');
    await expect(kcal).toContainText('de 2.759 kcal');
    await expect(kcal.getByText('Faltan 2.759 kcal')).toBeVisible();
    const favorites = meals(page).getByRole('button', { name: /^Favoritos/ });
    const frequent = meals(page).getByRole('button', { name: /^Frecuentes/ });
    await expect(frequent).toHaveAttribute('aria-expanded', 'true');
    await expect(favorites).toHaveAttribute('aria-expanded', 'false');
    await expect(favorites).toContainText('1 ítem');
    await favorites.click();
    await expect(favorites).toHaveAttribute('aria-expanded', 'true');

    // Un toque agrega al momento elegido; el encabezado plegado se actualiza.
    await meals(page).getByLabel('Se suma a').selectOption({ label: 'Snack' });
    await meals(page).getByRole('button', { name: 'Agregar Avena (100 g · 380 kcal)' }).click();
    await expect(page.locator('fg-toast').getByText('Agregaste Avena (100 g) a Snack.')).toBeVisible();
    await expect(kcal.getByText('Faltan 2.379 kcal')).toBeVisible();
    const snack = meals(page).getByRole('button', { name: /^Snack/ });
    await expect(snack).toContainText('1 ítem');
    await expect(snack).toContainText('380 kcal');
    // El teclado alterna el momento con Enter y con Espacio, sea cual sea su estado inicial (depende de la hora).
    const lunch = meals(page).getByRole('button', { name: /^Almuerzo/ });
    const started = await lunch.getAttribute('aria-expanded');
    expect(['true', 'false']).toContain(started);
    const flipped = started === 'true' ? 'false' : 'true';
    await lunch.focus();
    await lunch.press('Enter');
    await expect(lunch).toHaveAttribute('aria-expanded', flipped);
    await lunch.press('Space');
    await expect(lunch).toHaveAttribute('aria-expanded', started!);

    // Un vaso de agua suma 250 ml al día; deshacer lo último deja lo demás.
    const water = meals(page).getByRole('button', { name: '+ Vaso 250 ml' });
    await water.click();
    await expect(meals(page).getByText('Hoy: 1 vaso · 250 ml')).toBeVisible();
    await expect(page.locator('fg-toast').getByText('Agregaste un vaso de agua. Hoy: 1 vaso (250 ml).')).toBeVisible();
    await page.locator('fg-toast').getByRole('button', { name: 'Deshacer' }).last().click();
    await expect(meals(page).getByText('Hoy: 0 vasos · 0 ml')).toBeVisible();
    await expect(water).toBeFocused();
    await expect(kcal.getByText('Faltan 2.379 kcal')).toBeVisible();

    await page.reload();
    await expect(meals(page).locator('fg-kcal-card').getByText('Faltan 2.379 kcal')).toBeVisible();
    await expect(meals(page).getByText('Hoy: 0 vasos · 0 ml')).toBeVisible();
    await expect(meals(page).getByRole('button', { name: /^Snack/ })).toContainText('380 kcal');

    // «Agregar a Cena» abre el formulario con Cena y el día mostrado; Volver regresa a Comidas.
    await expandMoments(page);
    await meals(page).getByRole('link', { name: 'Agregar a Cena' }).click();
    await expect(page).toHaveURL('/nutrition/meals/new?meal=dinner');
    await expect(page.getByLabel('Momento')).toHaveValue('dinner');
    await page.getByRole('button', { name: 'Volver' }).click();
    await expect(page).toHaveURL('/nutrition');
    await meals(page).getByRole('button', { name: 'Día anterior' }).click();
    await expandMoments(page);
    await meals(page).getByRole('link', { name: 'Agregar a Almuerzo' }).click();
    await expect(page).toHaveURL(/\/nutrition\/meals\/new\?day=\d{4}-\d{2}-\d{2}&meal=lunch$/);
    await expect(page.getByLabel('Momento')).toHaveValue('lunch');
    await expect(page.getByLabel('Día')).toHaveValue(/\d{4}-\d{2}-\d{2}/);
  });
});
