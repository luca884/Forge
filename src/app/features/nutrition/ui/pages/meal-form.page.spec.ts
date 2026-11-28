import { localDayId } from '@features/health/domain/local-day';
import { createFood } from '../../domain/food.entity';
import { click, currentUrl, field, openCatalog, rice, riceSummary, seedCatalog, typeIn, view } from './catalog.testing';
import { alertText, editDay, enterFood, foodCatalog, moment, newMealUrl, savedMeals, setupMealForm } from './meal-form.testing';

const chicken = createFood({
  ...rice, id: 'nuevo', name: 'Pollo', kcalPer100g: 165, proteinPer100g: 31, carbsPer100g: 0, fatPer100g: 3.6,
});
const gramsError = 'Comida no válida: los gramos deben ser mayores a 0 y de hasta 10000';

describe('MealFormPage: new meal', () => {
  setupMealForm();

  it('defaults to the local day and the moment corresponding to the local hour', async () => {
    const clock = jest.spyOn(Date.prototype, 'getHours').mockReturnValue(15);
    try {
      const page = await openCatalog(newMealUrl);
      const day = field(page, 'Día');
      expect(day.type).toBe('date');
      expect(day.value).toBe(localDayId(new Date()));
      expect(day.max).toBe(day.value);
      expect(moment(page).value).toBe('teaTime');
      expect([...moment(page).options].map((option) => option.text)).toEqual([
        'Desayuno', 'Almuerzo', 'Merienda', 'Cena', 'Snack',
      ]);
    } finally {
      clock.mockRestore();
    }
  });

  it('preselects day and moment, previews 50 g of rice and keeps a copy of the food values', async () => {
    await seedCatalog(rice);
    const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=dinner`);
    expect(field(page, 'Día').value).toBe(editDay);
    expect(moment(page).value).toBe('dinner');
    await click(page, 'Arroz');
    expect(view(page).textContent).toContain(riceSummary);
    expect(field(page, 'Gramos').inputMode).toBe('decimal');
    typeIn(page, 'Gramos', '50,0');
    page.detectChanges();
    expect(view(page).textContent).toContain('Aporta: 65 kcal · P 1,4 g · C 14 g · G 0,2 g');
    await click(page, 'Guardar');
    expect(currentUrl()).toBe('/health');
    expect(view(page).textContent).toContain('Salud');

    await seedCatalog({ ...rice, name: 'Otro arroz', kcalPer100g: 150, proteinPer100g: 4, carbsPer100g: 30, fatPer100g: 1 });
    expect(await savedMeals()).toEqual([{
      id: 'nuevo', foodId: 'arroz', foodName: 'Arroz', day: editDay, meal: 'dinner', grams: 50,
      kcalPer100g: 130, proteinPer100g: 2.7, carbsPer100g: 28, fatPer100g: 0.3, updatedAt: expect.any(Number),
    }]);
  });

  it('previews 100 g of chicken entered inline and saves the food then the linked meal', async () => {
    const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=lunch`);
    await enterFood(page, 'Pollo');
    typeIn(page, 'Gramos', '100');
    page.detectChanges();
    expect(view(page).textContent).toContain('Aporta: 165 kcal · P 31 g · C 0 g · G 3,6 g');
    expect(await foodCatalog().list()).toEqual([]);
    expect(await savedMeals()).toEqual([]);
    await click(page, 'Guardar');
    expect(currentUrl()).toBe('/health');
    expect(await foodCatalog().list()).toEqual([{ ...chicken, updatedAt: expect.any(Number) }]);
    expect(await savedMeals()).toEqual([{
      id: 'nuevo', foodId: chicken.id, foodName: chicken.name, day: editDay, meal: 'lunch', grams: 100,
      kcalPer100g: 165, proteinPer100g: 31, carbsPer100g: 0, fatPer100g: 3.6, updatedAt: expect.any(Number),
    }]);
  });

  it.each(['0', ''])('rejects invalid grams "%s" with the domain message and saves nothing', async (grams) => {
    const page = await openCatalog(newMealUrl);
    await enterFood(page, 'Pollo');
    typeIn(page, 'Gramos', grams);
    await click(page, 'Guardar');
    expect(alertText(page)).toBe(gramsError);
    expect(currentUrl()).toBe(newMealUrl);
    expect(await savedMeals()).toEqual([]);
    expect(await foodCatalog().list()).toEqual([]);
  });

  it.each([
    ['Pollo', '-1', 'Alimento no válido: los valores no pueden ser negativos ni vacíos'],
    ['ARROZ', '165', 'Ya tenés un alimento con ese nombre.'],
  ])('rejects inline food %s with kcal %s and changes neither store', async (name, kcal, error) => {
    await seedCatalog(rice);
    const page = await openCatalog(newMealUrl);
    await enterFood(page, name, kcal);
    typeIn(page, 'Gramos', '100');
    await click(page, 'Guardar');
    expect(alertText(page)).toBe(error);
    expect(currentUrl()).toBe(newMealUrl);
    expect(await savedMeals()).toEqual([]);
    expect(await foodCatalog().list()).toEqual([createFood(rice)]);
  });

  it('rejects a future day before creating food or meal', async () => {
    const page = await openCatalog(newMealUrl);
    await enterFood(page, 'Pollo');
    typeIn(page, 'Día', '9999-12-31');
    typeIn(page, 'Gramos', '100');
    await click(page, 'Guardar');
    expect(alertText(page)).toBe('La fecha no puede ser futura.');
    expect(currentUrl()).toBe(newMealUrl);
    expect(await foodCatalog().list()).toEqual([]);
    expect(await savedMeals()).toEqual([]);
  });
});
