import { TestBed } from '@angular/core/testing';
import { createFood } from '../../domain/food.entity';
import { rice, riceSummary } from '../pages/catalog.testing';
import { FoodPickerComponent } from './food-picker.component';

const food = createFood(rice);
const gnocchi = createFood({ ...rice, id: 'gnocchi', name: 'Ñoquis' });

describe('FoodPickerComponent', () => {
  function render() {
    const fixture = TestBed.createComponent(FoodPickerComponent);
    fixture.componentRef.setInput('foods', [food, gnocchi]);
    fixture.detectChanges();
    return { fixture, root: fixture.nativeElement as HTMLElement };
  }

  it('searches by substring, ignoring case and accents; shows an empty result if none match', () => {
    const { fixture, root } = render();
    const search = root.querySelector('input')!;
    search.value = 'OQUÍ';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(Array.from(root.querySelectorAll('li button'), (button) => button.textContent?.trim())).toEqual(['Ñoquis']);

    search.value = 'pasta';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(root.textContent).toContain('No hay alimentos que coincidan.');
    expect(root.querySelector('li button')).toBeNull();
  });

  it('emits the selected food and displays its values per 100 g', () => {
    const { fixture, root } = render();
    const picked = jest.fn();
    fixture.componentInstance.chosen.subscribe(picked);
    root.querySelector<HTMLButtonElement>('li button')!.click();
    fixture.detectChanges();
    expect(picked).toHaveBeenCalledWith(food);
    expect(root.textContent).toContain(riceSummary);
  });

  it('offers inline entry when the catalog is empty', () => {
    const { fixture, root } = render();
    fixture.componentRef.setInput('foods', []);
    fixture.detectChanges();
    const requested = jest.fn();
    fixture.componentInstance.newFood.subscribe(requested);
    expect(root.textContent).toContain('Todavía no cargaste alimentos.');
    const button = [...root.querySelectorAll('button')].find(
      (el) => el.textContent?.trim() === 'No lo encuentro: cargar alimento nuevo',
    );
    expect(button).toBeDefined();
    button!.click();
    expect(requested).toHaveBeenCalledTimes(1);
  });
});

describe('FoodPickerComponent: el alimento que eligió la búsqueda', () => {
  it('muestra el alimento que le indica el padre por encima del último clic', () => {
    const fixture = TestBed.createComponent(FoodPickerComponent);
    fixture.componentRef.setInput('foods', [food, gnocchi]);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    root.querySelector<HTMLButtonElement>('li button')!.click();
    fixture.detectChanges();
    expect(root.querySelector('p')?.textContent?.trim()).toBe('Arroz');

    fixture.componentRef.setInput('selection', gnocchi);
    fixture.detectChanges();
    expect(root.querySelector('p')?.textContent?.trim()).toBe('Ñoquis');
  });
});
