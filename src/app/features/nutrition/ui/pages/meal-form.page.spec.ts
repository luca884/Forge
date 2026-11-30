import { localDayId } from '@features/health/domain/local-day';
import { createFood } from '../../domain/food.entity';
import { click, currentUrl, field, openCatalog, rice, riceSummary, seedCatalog, typeIn, view } from './catalog.testing';
import { alertText, editDay, enterFood, foodCatalog, moment, newMealUrl, savedMeals, setupMealForm } from './meal-form.testing';

const chicken = createFood({
  ...rice, id: 'nuevo', name: 'Pollo', kcalPer100g: 165, proteinPer100g: 31, carbsPer100g: 0, fatPer100g: 3.6,
});
const biscuits = createFood({
  ...rice, id: 'galletitas', name: 'Galletitas', kcalPer100g: 400, proteinPer100g: 6,
  carbsPer100g: 60, fatPer100g: 12, servingGrams: 30, servingLabel: '2 galletitas',
});
const bulkCereals = createFood({
  ...rice, id: 'cereales', name: 'Cereales', kcalPer100g: 370, proteinPer100g: 8,
  carbsPer100g: 80, fatPer100g: 3, servingGrams: 40,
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

  it('arranca en una porción del envase y registra su fracción con coma decimal', async () => {
    await seedCatalog(biscuits);
    const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=dinner`);

    await click(page, 'Galletitas');
    expect(field(page, 'Porciones').value).toBe('1');
    expect(view(page).textContent).toContain('2 galletitas · 30 g');
    expect(view(page).textContent).toContain('Aporta: 120 kcal · P 1,8 g · C 18 g · G 3,6 g');

    typeIn(page, 'Porciones', '0,5');
    page.detectChanges();
    expect(field(page, 'Porciones').inputMode).toBe('decimal');
    expect(view(page).textContent).toContain('Aporta: 60 kcal · P 0,9 g · C 9 g · G 1,8 g');
    await click(page, 'Guardar');

    expect(currentUrl()).toBe('/health');
    expect(await savedMeals()).toEqual([{
      id: 'nuevo', foodId: 'galletitas', foodName: 'Galletitas', day: editDay, meal: 'dinner', grams: 15,
      kcalPer100g: 400, proteinPer100g: 6, carbsPer100g: 60, fatPer100g: 12, updatedAt: expect.any(Number),
    }]);
  });

  it('pasa de porciones a gramos medidos sin reinterpretar la cantidad', async () => {
    await seedCatalog(bulkCereals);
    const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=dinner`);
    await click(page, 'Cereales');
    expect(field(page, 'Porciones').value).toBe('1');

    typeIn(page, 'Porciones', '0,5');
    page.detectChanges();
    await click(page, 'Gramos');
    expect(field(page, 'Gramos').value).toBe('20');

    typeIn(page, 'Gramos', '45');
    page.detectChanges();
    expect(view(page).textContent).toContain('Aporta: 166,5 kcal · P 3,6 g · C 36 g · G 1,4 g');
    await click(page, 'Guardar');

    expect(currentUrl()).toBe('/health');
    expect(await savedMeals()).toEqual([{
      id: 'nuevo', foodId: 'cereales', foodName: 'Cereales', day: editDay, meal: 'dinner', grams: 45,
      kcalPer100g: 370, proteinPer100g: 8, carbsPer100g: 80, fatPer100g: 3, updatedAt: expect.any(Number),
    }]);
  });

  it('con un alimento sin porción del envase sigue pidiendo gramos', async () => {
    await seedCatalog(rice);
    const page = await openCatalog(newMealUrl);

    await click(page, 'Arroz');
    expect(field(page, 'Gramos').value).toBe('');
    expect(view(page).textContent).not.toContain('Porciones');
  });

  it('carga el alimento nuevo con su porción del envase y registra los gramos medidos', async () => {
    const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=lunch`);
    await enterFood(page, 'Pollo');
    typeIn(page, 'Porción del envase (g)', '100');
    typeIn(page, 'Medida casera', '1 pechuga');
    typeIn(page, 'Gramos', '150');
    page.detectChanges();
    expect(view(page).textContent).toContain('Aporta: 247,5 kcal · P 46,5 g · C 0 g · G 5,4 g');

    await click(page, 'Guardar');

    expect(currentUrl()).toBe('/health');
    expect(await foodCatalog().list()).toEqual([
      { ...chicken, servingGrams: 100, servingLabel: '1 pechuga', updatedAt: expect.any(Number) },
    ]);
    expect(await savedMeals()).toEqual([{
      id: 'nuevo', foodId: chicken.id, foodName: chicken.name, day: editDay, meal: 'lunch', grams: 150,
      kcalPer100g: 165, proteinPer100g: 31, carbsPer100g: 0, fatPer100g: 3.6, updatedAt: expect.any(Number),
    }]);
  });

  it('conserva la cantidad exacta al ir y volver entre porciones y gramos', async () => {
    await seedCatalog(biscuits);
    const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=dinner`);
    await click(page, 'Galletitas');

    typeIn(page, 'Porciones', '0,25');
    page.detectChanges();
    expect(view(page).textContent).toContain('Aporta: 30 kcal · P 0,5 g · C 4,5 g · G 0,9 g');

    await click(page, 'Gramos');
    expect(field(page, 'Gramos').value).toBe('7,5');

    await click(page, 'Porciones');
    expect(field(page, 'Porciones').value).toBe('0,25');
    expect(view(page).textContent).toContain('= 7,5 g');

    await click(page, 'Guardar');
    expect(await savedMeals()).toEqual([{
      id: 'nuevo', foodId: 'galletitas', foodName: 'Galletitas', day: editDay, meal: 'dinner', grams: 7.5,
      kcalPer100g: 400, proteinPer100g: 6, carbsPer100g: 60, fatPer100g: 12, updatedAt: expect.any(Number),
    }]);
  });

  it('una división que no termina no mueve los gramos medidos', async () => {
    await seedCatalog(biscuits);
    const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=dinner`);
    await click(page, 'Galletitas');
    await click(page, 'Gramos');

    typeIn(page, 'Gramos', '50');
    page.detectChanges();
    await click(page, 'Porciones');
    expect(field(page, 'Porciones').value).toBe('1,667');
    expect(view(page).textContent).toContain('= 50 g');

    await click(page, 'Gramos');
    expect(field(page, 'Gramos').value).toBe('50');
    await click(page, 'Guardar');
    expect((await savedMeals())[0]?.grams).toBe(50);
  });

  it.each([['30', '0,5', '15'], ['300', '', '50'], ['100', '2', '200']])(
    'si el alimento nuevo pierde su porción de %s g, los gramos medidos no derivan',
    async (serving, portion, grams) => {
      const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=lunch`);
      await enterFood(page, 'Pollo');
      typeIn(page, 'Porción del envase (g)', serving);
      if (portion === '') typeIn(page, 'Gramos', grams);
      page.detectChanges();
      await click(page, 'Porciones');
      if (portion !== '') typeIn(page, 'Porciones', portion);
      page.detectChanges();
      expect(view(page).textContent).toContain(`= ${grams} g`);

      typeIn(page, 'Porción del envase (g)', '');
      page.detectChanges();
      expect(field(page, 'Gramos').value).toBe(grams);
      expect(view(page).textContent).not.toContain('Porciones');
      await click(page, 'Guardar');

      expect(currentUrl()).toBe('/health');
      const [saved] = await foodCatalog().list();
      expect(saved).toEqual({ ...chicken, updatedAt: expect.any(Number) });
      expect(saved).not.toHaveProperty('servingGrams');
      expect(saved).not.toHaveProperty('servingLabel');
      expect((await savedMeals())[0]?.grams).toBe(Number(grams));
    },
  );

  it('al editar la porción a mano, la vuelta a gramos usa la última porción válida', async () => {
    const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=lunch`);
    await enterFood(page, 'Pollo');
    typeIn(page, 'Porción del envase (g)', '300');
    typeIn(page, 'Gramos', '50');
    page.detectChanges();
    await click(page, 'Porciones');
    expect(field(page, 'Porciones').value).toBe('0,167');
    expect(view(page).textContent).toContain('= 50 g');

    typeIn(page, 'Porciones', '0,2');
    page.detectChanges();
    expect(view(page).textContent).toContain('= 60 g');

    typeIn(page, 'Porción del envase (g)', '');
    page.detectChanges();
    expect(field(page, 'Gramos').value).toBe('60');
  });

  it('no inventa una cantidad cuando lo escrito no es un número', async () => {
    await seedCatalog(biscuits);
    const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=dinner`);
    await click(page, 'Galletitas');

    typeIn(page, 'Porciones', 'dos');
    page.detectChanges();
    expect(view(page).textContent).not.toContain('Aporta:');

    await click(page, 'Gramos');
    expect(field(page, 'Gramos').value).toBe('');
    await click(page, 'Guardar');
    expect(alertText(page)).toBe(gramsError);
    expect(await savedMeals()).toEqual([]);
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
