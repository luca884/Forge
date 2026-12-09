import { localDayId } from '@features/health/domain/local-day';
import { addDays } from '@features/health/domain/health-trend';
import { field, openCatalog, rice, seedCatalog } from './catalog.testing';
import { editDay, mealStorage, moment, newMealUrl, riceMeal, setupMealForm } from './meal-form.testing';

describe('MealFormPage: moment and day from the link of a moment', () => {
  setupMealForm();
  const today = localDayId(new Date());

  it('preselects the moment and the day it is given', async () => {
    const page = await openCatalog(`${newMealUrl}?day=${editDay}&meal=teaTime`);
    expect([moment(page).value, field(page, 'Día').value]).toEqual(['teaTime', editDay]);
  });

  it('preselects only the moment when the day is left out (today)', async () => {
    const page = await openCatalog(`${newMealUrl}?meal=snack`);
    expect([moment(page).value, field(page, 'Día').value]).toEqual(['snack', today]);
  });

  it.each(['brunch', '', 'LUNCH', 'toString'])('ignores the unknown moment "%s" and keeps the moment for the hour', async (meal) => {
    jest.spyOn(Date.prototype, 'getHours').mockReturnValue(8);
    const page = await openCatalog(`${newMealUrl}?meal=${meal}`);
    expect(moment(page).value).toBe('breakfast');
  });

  it.each(['2026-13-40', 'hoy', '', addDays(today, 1)])('ignores the invalid or future day "%s", keeping today', async (day) => {
    const page = await openCatalog(`${newMealUrl}?day=${day}&meal=dinner`);
    expect([field(page, 'Día').value, moment(page).value]).toEqual([today, 'dinner']);
  });

  it('does not let the params override a meal that is being edited', async () => {
    await seedCatalog(rice);
    await mealStorage().save(riceMeal);
    const page = await openCatalog('/nutrition/meals/m1/edit?meal=dinner&day=2025-11-01');
    expect([moment(page).value, field(page, 'Día').value]).toEqual(['lunch', '2025-11-28']);
  });
});
