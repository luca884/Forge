import { MEALS, type MealEntry } from '../../domain/meal-entry.entity';
import { defaultMeal, formatMealPreview, MEAL_LABELS } from './meal-format';

const rice: MealEntry = {
  id: 'm1', day: '2026-11-28', meal: 'lunch', foodId: 'arroz', foodName: 'Arroz', grams: 50,
  kcalPer100g: 130, proteinPer100g: 2.7, carbsPer100g: 28, fatPer100g: 0.3, updatedAt: 1,
};

describe('meal formatting', () => {
  it('labels every moment in display order', () => {
    expect(MEALS.map((meal) => MEAL_LABELS[meal])).toEqual(['Desayuno', 'Almuerzo', 'Merienda', 'Cena', 'Snack']);
  });

  it.each([
    [0, 'breakfast'], [10, 'breakfast'], [11, 'lunch'], [14, 'lunch'], [15, 'teaTime'],
    [18, 'teaTime'], [19, 'dinner'], [22, 'dinner'], [23, 'snack'],
  ])('defaults to %s hours → %s', (hour, meal) => {
    expect(defaultMeal(hour)).toBe(meal);
  });

  it('formats the scaled and rounded nutrients of 50 g of rice', () => {
    expect(formatMealPreview(rice)).toBe('Aporta: 65 kcal · P 1,4 g · C 14 g · G 0,2 g');
  });

  it('formats the nutrients of 100 g of chicken', () => {
    const chicken = { ...rice, grams: 100, kcalPer100g: 165, proteinPer100g: 31, carbsPer100g: 0, fatPer100g: 3.6 };
    expect(formatMealPreview(chicken)).toBe('Aporta: 165 kcal · P 31 g · C 0 g · G 3,6 g');
  });
});
