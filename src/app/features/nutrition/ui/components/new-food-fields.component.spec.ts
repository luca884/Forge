import { TestBed } from '@angular/core/testing';
import { createNewFoodForm, newFoodInput, NewFoodFieldsComponent } from './new-food-fields.component';

describe('NewFoodFieldsComponent', () => {
  it('edits the five inline fields and parses per-100 g values with comma decimals', () => {
    const form = createNewFoodForm();
    const fixture = TestBed.createComponent(NewFoodFieldsComponent);
    fixture.componentRef.setInput('form', form);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelector('legend')?.textContent?.trim()).toBe('Valores cada 100 g');
    expect(Array.from(root.querySelectorAll('label'), (el) => el.textContent?.trim())).toEqual([
      'Nombre', 'Calorías (kcal)', 'Proteína (g)', 'Carbohidratos (g)', 'Grasas (g)',
    ]);
    const inputs = [...root.querySelectorAll('input')];
    expect(inputs.slice(1).map((input) => input.inputMode)).toEqual(Array(4).fill('decimal'));
    ['Arroz', '130', '2,7', '28', '0,3'].forEach((value, index) => {
      inputs[index].value = value;
      inputs[index].dispatchEvent(new Event('input'));
    });
    expect(newFoodInput(form.getRawValue())).toEqual({
      name: 'Arroz', kcalPer100g: 130, proteinPer100g: 2.7, carbsPer100g: 28, fatPer100g: 0.3,
    });
  });
});
