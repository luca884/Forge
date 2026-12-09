import { TestBed } from '@angular/core/testing';
import { createFood } from '../../domain/food.entity';
import { rice, riceSummary } from '../pages/catalog.testing';
import { installDialogTestMethods } from './food-sheet.testing';
import { FoodPickerComponent } from './food-picker.component';

const food = createFood(rice);
const gnocchi = createFood({ ...rice, id: 'gnocchi', name: 'Ñoquis', servingGrams: 80 });

describe('FoodPickerComponent', () => {
  beforeEach(installDialogTestMethods);

  function render(foods = [food, gnocchi]) {
    const fixture = TestBed.createComponent(FoodPickerComponent);
    fixture.componentRef.setInput('foods', foods);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const opener = root.querySelector<HTMLButtonElement>('button[aria-haspopup="dialog"]')!;
    expect(opener?.textContent?.trim()).toBe('Elegir alimento');
    const sheet = root.querySelector('dialog')!;
    expect(sheet.open).toBe(false);
    opener.click();
    fixture.detectChanges();
    expect(sheet.open).toBe(true);
    return { fixture, root, sheet, opener };
  }

  it('shows the catalog and filters by name ignoring case and accents', () => {
    const { fixture, sheet, opener } = render();
    expect(sheet.getAttribute('aria-modal')).toBe('true');
    expect(sheet.querySelector('h2')?.id).toBe(sheet.getAttribute('aria-labelledby'));
    expect(sheet.querySelectorAll('li button')).toHaveLength(2);
    expect(sheet.textContent).toContain('130 kcal');
    expect(sheet.textContent).toContain('2 cargados anteriormente · Cada 100 g');
    const search = sheet.querySelector('input')!;
    const before = (value: string) => {
      search.value = value;
      search.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    before('OQUÍ');
    expect(sheet.querySelectorAll('li button')).toHaveLength(1);
    expect(sheet.querySelector('li button')?.textContent).toContain('Ñoquis');
    expect(sheet.textContent).toContain('1 resultado · Cada 100 g');
    before('pasta');
    expect(sheet.textContent).toContain('No hay alimentos que coincidan.');
    expect(sheet.querySelector('li button')).toBeNull();

    sheet.querySelector<HTMLButtonElement>('[aria-label="Cerrar selector"]')!.click();
    opener.click();
    fixture.detectChanges();
    expect(search.value).toBe('');
    expect(sheet.querySelectorAll('li button')).toHaveLength(2);
  });

  it.each(['close button', 'cancel event', 'backdrop'])('restores focus after %s', (method) => {
    const { sheet, opener } = render();
    const close = sheet.querySelector<HTMLButtonElement>('[aria-label="Cerrar selector"]')!;
    expect(document.activeElement).toBe(close);
    if (method === 'close button') close.click();
    if (method === 'cancel event') sheet.dispatchEvent(new Event('cancel', { cancelable: true }));
    if (method === 'backdrop') sheet.click();
    expect(sheet.open).toBe(false);
    expect(document.activeElement).toBe(opener);
  });

  it('emits the selected food, closes and displays its values per 100 g', () => {
    const { fixture, root, sheet, opener } = render();
    const picked = jest.fn();
    fixture.componentInstance.chosen.subscribe(picked);
    sheet.querySelector<HTMLButtonElement>('li button')!.click();
    fixture.detectChanges();
    expect(picked).toHaveBeenCalledTimes(1);
    expect(picked).toHaveBeenCalledWith(food);
    expect(sheet.open).toBe(false);
    expect(document.activeElement).toBe(opener);
    expect(opener.textContent?.trim()).toBe('Cambiar alimento');
    expect(root.querySelector('[role="status"]')?.textContent).toContain(riceSummary);

    fixture.componentRef.setInput('selection', gnocchi);
    fixture.detectChanges();
    const card = root.querySelector('section [role="status"]')!;
    expect(card.textContent).toContain('Alimento elegido');
    expect([...card.querySelectorAll('p')].map((line) => line.textContent?.trim())).toEqual(['Ñoquis']);
    opener.click();
    expect(sheet.querySelector('[aria-pressed="true"]')?.textContent).toContain('Ñoquis');
    expect(sheet.textContent).toContain('2 cargados anteriormente · Cada 100 g');
  });

  it('offers inline entry when the catalog is empty', () => {
    const { fixture, sheet } = render([]);
    const requested = jest.fn();
    fixture.componentInstance.newFood.subscribe(requested);
    expect(sheet.textContent).toContain('Todavía no cargaste alimentos.');
    const button = [...sheet.querySelectorAll('button')].find(
      (el) => el.textContent?.trim() === 'No lo encuentro: cargar alimento nuevo',
    )!;
    button.click();
    expect(requested).toHaveBeenCalledTimes(1);
    expect(sheet.open).toBe(false);
  });

  it('in adding mode keeps offering to add: no chosen card, no "cargar alimento nuevo", and still emits each pick', () => {
    const fixture = TestBed.createComponent(FoodPickerComponent);
    fixture.componentRef.setInput('foods', [food, gnocchi]);
    fixture.componentRef.setInput('adding', true);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const chosen = jest.fn();
    fixture.componentInstance.chosen.subscribe(chosen);
    expect(root.querySelector('h2')?.textContent).toBe('Ingredientes');
    const opener = root.querySelector<HTMLButtonElement>('button[aria-haspopup="dialog"]')!;
    expect(opener.textContent?.trim()).toBe('Agregar alimento');
    opener.click();
    fixture.detectChanges();
    const sheet = root.querySelector('dialog')!;
    expect([...sheet.querySelectorAll('button')].some((el) => el.textContent?.includes('cargar alimento nuevo'))).toBe(false);
    sheet.querySelector<HTMLButtonElement>('li button')!.click();
    fixture.detectChanges();
    expect(chosen).toHaveBeenCalledWith(food);
    expect(root.querySelector('[role="status"]')?.textContent).not.toContain('Alimento elegido');
    expect(opener.textContent?.trim()).toBe('Agregar alimento');
  });
});
