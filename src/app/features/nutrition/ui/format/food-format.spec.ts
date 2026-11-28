import { formatFoodNutrients, parseDecimal } from './food-format';

describe('food-format', () => {
  it.each<[string, number]>([[' 2,7 ', 2.7], ['0.3', 0.3], ['0', 0], ['-1', -1]])('interpreta "%s" como %s', (text, value) => {
    expect(parseDecimal(text)).toBe(value);
  });

  it.each(['', ' ', 'abc', '1,2,3'])('deja que el dominio rechace "%s" en vez de convertirlo a cero', (text) => {
    expect(parseDecimal(text)).toBeNaN();
  });

  it('muestra los nutrientes cada 100 g con coma decimal y sin decimales innecesarios', () => {
    expect(formatFoodNutrients({ kcalPer100g: 130, proteinPer100g: 2.7, carbsPer100g: 28, fatPer100g: 0.3 }))
      .toBe('130 kcal · P 2,7 g · C 28 g · G 0,3 g cada 100 g');
  });
});
