import {
  formatServing,
  gramsOfPortions,
  per100gFromServing,
  perServingFrom100g,
  portionsOfGrams,
  servingOf,
} from './food-portion';

describe('food-portion', () => {
  it('pasa porciones a gramos y redondea a 1 decimal como nutrientsOf', () => {
    expect(gramsOfPortions(1, 30)).toBe(30);
    expect(gramsOfPortions(0.5, 30)).toBe(15);
    expect(gramsOfPortions(1.5, 33)).toBe(49.5);
    expect(gramsOfPortions(0.05, 30)).toBe(1.5);
    expect(gramsOfPortions(0.15, 30)).toBe(4.5);
  });

  it('vuelve de gramos a porciones sin cambiar la cantidad registrada', () => {
    expect(portionsOfGrams(30, 30)).toBe(1);
    expect(portionsOfGrams(45, 30)).toBe(1.5);
    expect(portionsOfGrams(15, 30)).toBe(0.5);
    // Una fracción chica no se pierde: 7,5 g de 30 g son 0,25 porciones, no 0,3.
    expect(portionsOfGrams(7.5, 30)).toBe(0.25);
    // Un cociente que no termina se redondea, pero vuelve a los mismos gramos.
    expect(portionsOfGrams(50, 30)).toBe(1.667);
    expect(gramsOfPortions(portionsOfGrams(50, 30), 30)).toBe(50);
  });

  it('guarda cada 100 g los valores que el envase declara por porción', () => {
    expect(per100gFromServing({ kcal: 100, protein: 10, carbs: 20, fat: 12 }, 30)).toEqual({
      kcal: 333.3,
      protein: 33.3,
      carbs: 66.7,
      fat: 40,
    });
    expect(per100gFromServing({ kcal: 65, protein: 1.4, carbs: 14, fat: 0.2 }, 50)).toEqual({
      kcal: 130,
      protein: 2.8,
      carbs: 28,
      fat: 0.4,
    });
  });

  it('al cambiar de base no mueve los valores canónicos cada 100 g', () => {
    const per100g = { kcal: 130, protein: 2.7, carbs: 28, fat: 0.3 };
    const perServing = perServingFrom100g(per100g, 50);
    expect(perServing).toEqual({ kcal: 65, protein: 1.35, carbs: 14, fat: 0.15 });
    expect(per100gFromServing(perServing, 50)).toEqual(per100g);

    const biscuit = { kcal: 333.3, protein: 33.3, carbs: 66.7, fat: 40 };
    expect(per100gFromServing(perServingFrom100g(biscuit, 30), 30)).toEqual(biscuit);
  });

  it('describe la porción del envase tal como la escribe, con coma decimal', () => {
    expect(formatServing({ grams: 30, label: '2 galletitas' })).toBe('2 galletitas · 30 g');
    expect(formatServing({ grams: 190 })).toBe('190 g');
    expect(formatServing({ grams: 12.5 })).toBe('12,5 g');
  });

  it('solo hay porción del envase cuando los gramos son un número positivo', () => {
    expect(servingOf({ servingGrams: 30, servingLabel: ' 2 galletitas ' })).toEqual({ grams: 30, label: '2 galletitas' });
    expect(servingOf({ servingGrams: 30 })).toEqual({ grams: 30 });
    expect(servingOf({})).toBeNull();
    expect(servingOf({ servingLabel: '2 galletitas' })).toBeNull();
    expect(servingOf({ servingGrams: 0 })).toBeNull();
    expect(servingOf({ servingGrams: NaN })).toBeNull();
  });
});
