import { createFood } from '../../domain/food.entity';
import { click, currentUrl, field, openCatalog, rice, riceSummary, seedCatalog, typeIn, view } from './catalog.testing';
import {
  alertText, editDay, editMealUrl, foodCatalog, mealStorage, moment, riceMeal, savedMeals, setMoment, setupMealForm,
} from './meal-form.testing';

describe('MealFormPage: editing', () => {
  setupMealForm();

  it('edits day, moment and grams while displaying and preserving the stored food snapshot', async () => {
    const correctedRice = { ...rice, name: 'Arroz corregido', kcalPer100g: 140 };
    await seedCatalog(correctedRice);
    await mealStorage().save(riceMeal);
    const page = await openCatalog(editMealUrl);
    expect(view(page).textContent).toContain('Arroz');
    expect(view(page).textContent).toContain(riceSummary);
    expect(view(page).textContent).not.toContain('Arroz corregido');
    expect(view(page).textContent).not.toContain('No lo encuentro: cargar alimento nuevo');
    expect([...view(page).querySelectorAll('input')]).toEqual([field(page, 'Día'), field(page, 'Gramos')]);
    expect(field(page, 'Día').value).toBe(riceMeal.day);
    expect(moment(page).value).toBe('lunch');
    expect(field(page, 'Gramos').value).toBe('50');

    typeIn(page, 'Día', editDay);
    setMoment(page, 'dinner');
    typeIn(page, 'Gramos', '75,5');
    await click(page, 'Guardar');
    expect(currentUrl()).toBe(`/nutrition?day=${editDay}`);
    expect(await savedMeals()).toEqual([{
      ...riceMeal, day: editDay, meal: 'dinner', grams: 75.5, updatedAt: expect.any(Number),
    }]);
    expect(await foodCatalog().list()).toEqual([createFood(correctedRice)]);
  });

  it('no vuelve a resolver los gramos desde el catálogo al editar', async () => {
    await seedCatalog({ ...rice, servingGrams: 30, servingLabel: '2 galletitas' });
    await mealStorage().save({ ...riceMeal, grams: 75 });
    const page = await openCatalog(editMealUrl);
    expect(field(page, 'Gramos').value).toBe('75');
    expect(view(page).textContent).not.toContain('2 galletitas');
    expect(field(page, 'Día').value).toBe(riceMeal.day);

    typeIn(page, 'Gramos', '90');
    await click(page, 'Guardar');

    expect(currentUrl()).toBe(`/nutrition?day=${riceMeal.day}`);
    expect(await savedMeals()).toEqual([{ ...riceMeal, grams: 90, updatedAt: expect.any(Number) }]);
    expect(await foodCatalog().list()).toEqual([
      createFood({ ...rice, servingGrams: 30, servingLabel: '2 galletitas' }),
    ]);
  });

  it('deletes only the meal and returns to the recorded day in Comidas', async () => {
    await seedCatalog(rice);
    await mealStorage().save(riceMeal);
    const page = await openCatalog(editMealUrl);
    await click(page, 'Borrar comida');
    expect(currentUrl()).toBe(`/nutrition?day=${riceMeal.day}`);
    expect(await savedMeals()).toEqual([]);
    expect(await foodCatalog().list()).toEqual([createFood(rice)]);
  });

  it('shows the domain message and no editable fields for an unknown id', async () => {
    await seedCatalog(rice);
    await mealStorage().save(riceMeal);
    const url = '/nutrition/meals/unknown/edit';
    const page = await openCatalog(url);
    expect(alertText(page)).toBe('No existe esa comida.');
    expect(view(page).querySelector('form')).toBeNull();
    expect(view(page).textContent).not.toContain('Borrar comida');
    expect(currentUrl()).toBe(url);
    expect(await savedMeals()).toEqual([riceMeal]);
    expect(await foodCatalog().list()).toEqual([createFood(rice)]);
  });
});
