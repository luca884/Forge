import { TestBed } from '@angular/core/testing';
import { NUTRIENT_BASIS } from '../format/food-portion';
import { createNewFoodForm, newFoodInput, NewFoodFieldsComponent } from './new-food-fields.component';

const LABELS = [
  'Nombre',
  'Calorías (kcal)',
  'Proteína (g)',
  'Carbohidratos (g)',
  'Grasas (g)',
  'Porción del envase (g)',
  'Medida casera',
];

function inputByLabel(root: HTMLElement, label: string): HTMLInputElement {
  const input = Array.from(root.querySelectorAll('label'))
    .find((el) => el.textContent?.trim() === label)?.querySelector('input');
  if (!input) throw new Error(`No hay un campo con etiqueta "${label}"`);
  return input;
}

function buttonByText(root: HTMLElement, text: string): HTMLButtonElement {
  const button = Array.from(root.querySelectorAll('button')).find((el) => el.textContent?.trim() === text);
  if (!button) throw new Error(`No hay un botón con texto "${text}"`);
  return button;
}

function render() {
  const form = createNewFoodForm();
  const fixture = TestBed.createComponent(NewFoodFieldsComponent);
  const root = fixture.nativeElement as HTMLElement;
  const sync = (): void => {
    fixture.componentRef.setInput('form', form);
    fixture.detectChanges();
  };
  sync();
  return {
    form,
    fixture,
    root,
    sync,
    type(label: string, text: string): void {
      const input = inputByLabel(root, label);
      input.value = text;
      input.dispatchEvent(new Event('input'));
      sync();
    },
    press(text: string): void {
      buttonByText(root, text).click();
      sync();
    },
    legend(): string | undefined {
      return root.querySelector('legend')?.textContent?.trim();
    },
    pressed(text: string): string | undefined {
      return buttonByText(root, text).getAttribute('aria-pressed') ?? undefined;
    },
  };
}

describe('NewFoodFieldsComponent', () => {
  it('edita nombre, valores y porción del envase, y arma la entrada cada 100 g', () => {
    const fields = render();

    expect(fields.legend()).toBe('Valores cada 100 g');
    expect(Array.from(fields.root.querySelectorAll('label'), (el) => el.textContent?.trim())).toEqual(LABELS);
    expect([...fields.root.querySelectorAll('input')].slice(1, 5).map((input) => input.inputMode))
      .toEqual(Array(4).fill('decimal'));

    ['Arroz', '130', '2,7', '28', '0,3'].forEach((value, index) => {
      const input = [...fields.root.querySelectorAll('input')][index];
      if (!input) throw new Error(`Expected an input at index ${index}`);
      input.value = value;
      input.dispatchEvent(new Event('input'));
    });
    fields.sync();
    expect(newFoodInput(fields.form.getRawValue())).toStrictEqual({
      name: 'Arroz',
      kcalPer100g: 130,
      proteinPer100g: 2.7,
      carbsPer100g: 28,
      fatPer100g: 0.3,
      servingGrams: undefined,
      servingLabel: '',
    });

    fields.type('Porción del envase (g)', '30');
    fields.type('Medida casera', ' 2 galletitas ');
    expect(newFoodInput(fields.form.getRawValue())).toStrictEqual({
      name: 'Arroz',
      kcalPer100g: 130,
      proteinPer100g: 2.7,
      carbsPer100g: 28,
      fatPer100g: 0.3,
      servingGrams: 30,
      servingLabel: '2 galletitas',
    });
  });

  it('carga los valores como los imprime el envase y los guarda cada 100 g', () => {
    const fields = render();

    fields.type('Nombre', 'Yogur entero');
    fields.type('Porción del envase (g)', '190');
    fields.press('Por porción');
    expect(fields.legend()).toBe('Valores por porción (190 g)');
    expect(fields.pressed('Por porción')).toBe('true');
    expect(fields.pressed('Cada 100 g')).toBe('false');

    fields.type('Calorías (kcal)', '100');
    fields.type('Proteína (g)', '5');
    fields.type('Carbohidratos (g)', '12');
    fields.type('Grasas (g)', '3');

    expect(fields.root.textContent).toContain('Equivale a 52,6 kcal · P 2,6 g · C 6,3 g · G 1,6 g cada 100 g');
    expect(newFoodInput(fields.form.getRawValue())).toStrictEqual({
      name: 'Yogur entero',
      kcalPer100g: 52.6,
      proteinPer100g: 2.6,
      carbsPer100g: 6.3,
      fatPer100g: 1.6,
      servingGrams: 190,
      servingLabel: '',
    });
  });

  it('cambia de base de forma visible y sin mover los valores que se cargaron', () => {
    const fields = render();

    fields.type('Porción del envase (g)', '50');
    fields.type('Calorías (kcal)', '130');
    fields.type('Proteína (g)', '2,7');
    fields.type('Carbohidratos (g)', '28');
    fields.type('Grasas (g)', '0,3');

    fields.press('Por porción');
    expect(inputByLabel(fields.root, 'Calorías (kcal)').value).toBe('65');
    expect(inputByLabel(fields.root, 'Proteína (g)').value).toBe('1,35');
    expect(inputByLabel(fields.root, 'Carbohidratos (g)').value).toBe('14');
    expect(inputByLabel(fields.root, 'Grasas (g)').value).toBe('0,15');

    fields.press('Cada 100 g');
    expect(inputByLabel(fields.root, 'Calorías (kcal)').value).toBe('130');
    expect(inputByLabel(fields.root, 'Proteína (g)').value).toBe('2,7');
    expect(inputByLabel(fields.root, 'Carbohidratos (g)').value).toBe('28');
    expect(inputByLabel(fields.root, 'Grasas (g)').value).toBe('0,3');
  });

  it('no deja cargar valores por porción sin los gramos de la porción', () => {
    const fields = render();

    expect(buttonByText(fields.root, 'Por porción').disabled).toBe(true);
    fields.type('Porción del envase (g)', '30');
    expect(buttonByText(fields.root, 'Por porción').disabled).toBe(false);

    fields.press('Por porción');
    fields.type('Calorías (kcal)', '100');
    fields.type('Porción del envase (g)', '');
    expect(fields.root.textContent).toContain('Poné los gramos de la porción para cargar los valores por porción.');
    expect(buttonByText(fields.root, 'Cada 100 g').disabled).toBe(false);
    expect(() => newFoodInput(fields.form.getRawValue()))
      .toThrow('Alimento no válido: para cargar los valores por porción, poné los gramos de la porción');

    fields.type('Porción del envase (g)', '30');
    fields.press('Cada 100 g');
    expect(newFoodInput(fields.form.getRawValue()).kcalPer100g).toBe(333.3);
  });

  it('vuelve a cada 100 g con la última porción válida y guarda el envase sin porción', () => {
    const fields = render();

    fields.type('Porción del envase (g)', '190');
    fields.press('Por porción');
    ['100', '5', '12', '3'].forEach((value, index) =>
      fields.type(['Calorías (kcal)', 'Proteína (g)', 'Carbohidratos (g)', 'Grasas (g)'][index]!, value));

    // El envase se queda sin gramos: los valores por porción siguen siendo por porción.
    fields.type('Porción del envase (g)', '');
    expect(inputByLabel(fields.root, 'Calorías (kcal)').value).toBe('100');
    expect(fields.legend()).toBe('Valores por porción');
    expect(fields.root.textContent).toContain('Poné los gramos de la porción para cargar los valores por porción.');
    expect(buttonByText(fields.root, 'Cada 100 g').disabled).toBe(false);

    fields.press('Cada 100 g');
    expect(fields.legend()).toBe('Valores cada 100 g');
    expect(inputByLabel(fields.root, 'Calorías (kcal)').value).toBe('52,6');
    expect(inputByLabel(fields.root, 'Proteína (g)').value).toBe('2,6');
    expect(inputByLabel(fields.root, 'Carbohidratos (g)').value).toBe('6,3');
    expect(inputByLabel(fields.root, 'Grasas (g)').value).toBe('1,6');
    expect(newFoodInput(fields.form.getRawValue())).toStrictEqual({
      name: '',
      kcalPer100g: 52.6,
      proteinPer100g: 2.6,
      carbsPer100g: 6.3,
      fatPer100g: 1.6,
      servingGrams: undefined,
      servingLabel: '',
    });
  });

  it('no acepta un borrador por porción sin ninguna porción válida', () => {
    const fields = render();

    // La UI no deja llegar acá (`Por porción` está deshabilitado sin gramos), pero el guardado tampoco.
    expect(buttonByText(fields.root, 'Por porción').disabled).toBe(true);
    fields.form.controls.nutrientBasis.setValue(NUTRIENT_BASIS.PER_SERVING);
    fields.form.controls.kcalPer100g.setValue('100');
    fields.sync();
    expect(() => newFoodInput(fields.form.getRawValue()))
      .toThrow('Alimento no válido: para cargar los valores por porción, poné los gramos de la porción');
  });

  it('al volver a cada 100 g conserva el canónico exacto que no se editó', () => {
    const fields = render();
    fields.type('Porción del envase (g)', '3');
    fields.type('Calorías (kcal)', '130,2');
    fields.type('Proteína (g)', '10');
    fields.type('Carbohidratos (g)', '20');
    fields.type('Grasas (g)', '5');

    fields.press('Por porción');
    expect(inputByLabel(fields.root, 'Calorías (kcal)').value).toBe('3,91');

    fields.type('Porción del envase (g)', '');
    fields.press('Cada 100 g');
    expect(inputByLabel(fields.root, 'Calorías (kcal)').value).toBe('130,2');
    expect(inputByLabel(fields.root, 'Proteína (g)').value).toBe('10');
    expect(inputByLabel(fields.root, 'Carbohidratos (g)').value).toBe('20');
    expect(inputByLabel(fields.root, 'Grasas (g)').value).toBe('5');
    expect(newFoodInput(fields.form.getRawValue()).kcalPer100g).toBe(130.2);
  });

  it('convierte solo el valor por porción que se editó y conserva los demás', () => {
    const fields = render();
    fields.type('Porción del envase (g)', '3');
    fields.type('Calorías (kcal)', '130,2');
    fields.type('Proteína (g)', '10');
    fields.type('Carbohidratos (g)', '20');
    fields.type('Grasas (g)', '5');

    fields.press('Por porción');
    fields.type('Calorías (kcal)', '4');
    fields.press('Cada 100 g');
    expect(inputByLabel(fields.root, 'Calorías (kcal)').value).toBe('133,3');
    expect(inputByLabel(fields.root, 'Proteína (g)').value).toBe('10');
    expect(inputByLabel(fields.root, 'Carbohidratos (g)').value).toBe('20');
    expect(inputByLabel(fields.root, 'Grasas (g)').value).toBe('5');
  });

  it('si los gramos de la porción cambian, mantiene la base y muestra la conversión', () => {
    const fields = render();

    fields.type('Porción del envase (g)', '190');
    fields.press('Por porción');
    ['100', '5', '12', '3'].forEach((value, index) =>
      fields.type(['Calorías (kcal)', 'Proteína (g)', 'Carbohidratos (g)', 'Grasas (g)'][index]!, value));

    fields.type('Porción del envase (g)', '200');
    expect(fields.legend()).toBe('Valores por porción (200 g)');
    expect(fields.pressed('Por porción')).toBe('true');
    expect(inputByLabel(fields.root, 'Calorías (kcal)').value).toBe('100');
    expect(fields.root.textContent).toContain('Equivale a 50 kcal · P 2,5 g · C 6 g · G 1,5 g cada 100 g');
  });
});
