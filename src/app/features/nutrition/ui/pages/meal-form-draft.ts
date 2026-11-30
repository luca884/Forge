import { computed, effect, inject, signal, type Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder } from '@angular/forms';
import type { ParamMap } from '@angular/router';
import { isDayId } from '@features/health/domain/health-day.entity';
import { localDayId } from '@features/health/domain/local-day';
import { map } from 'rxjs';
import { createFood, InvalidFoodInputError, type Food } from '../../domain/food.entity';
import { createMealEntry, MAX_MEAL_GRAMS, MEALS, type MealEntry } from '../../domain/meal-entry.entity';
import type { SaveFoodInput } from '../../domain/use-cases/save-food.use-case';
import type { MealEntryChange } from '../../domain/use-cases/update-meal-entry.use-case';
import {
  createNewFoodForm,
  declaredServing,
  newFoodInput,
  type NewFoodFormValue,
} from '../components/new-food-fields.component';
import { applyProductDraft, type BarcodePrefill } from '../components/barcode-lookup.component';
import { formatDecimal, parseDecimal } from '../format/food-format';
import {
  formatServing,
  gramsOfPortions,
  PORTION_BASIS,
  portionsOfGrams,
  servingOf,
  type PortionBasis,
} from '../format/food-portion';
import { defaultMeal, formatMealPreview } from '../format/meal-format';

/** El monto que se quedó fijo al cambiar de base: vale mientras no se edite esa base. */
interface PortionSwitch {
  readonly basis: PortionBasis;
  readonly text: string;
  readonly grams: number;
  readonly serving: number | null;
}

export function createMealFormDraft(query: ParamMap, entry: Signal<MealEntry | null>) {
  const now = new Date();
  const today = localDayId(now);
  const requestedDay = query.get('day');
  const day = requestedDay !== null && isDayId(requestedDay) && requestedDay <= today ? requestedDay : today;
  const meal = MEALS.find((meal) => meal === query.get('meal')) ?? defaultMeal(now.getHours());
  const form = inject(FormBuilder).nonNullable.group({ day, meal, grams: '', portions: '' });
  const foodForm = createNewFoodForm();
  const selectedFood = signal<Food | null>(null);
  const inlineFood = signal(false);
  /** El código del envase con el que se cargó el alimento nuevo: se guarda con él, si es válido. */
  const barcode = signal<string | undefined>(undefined);
  /** Un producto encontrado que reemplazaría lo que la persona ya escribió: espera su decisión. */
  const pendingPrefill = signal<BarcodePrefill | null>(null);
  const chosenBasis = signal<PortionBasis>(PORTION_BASIS.GRAMS);
  const values = toSignal(form.valueChanges.pipe(map(() => form.getRawValue())), { initialValue: form.getRawValue() });
  const foodValues = toSignal(foodForm.valueChanges.pipe(map(() => foodForm.getRawValue())), {
    initialValue: foodForm.getRawValue(),
  });

  /** La porción que declara el envase: la del alimento elegido o la del que se está cargando a mano. */
  const packaging = computed(() => {
    const picked = selectedFood();
    if (picked !== null) return servingOf(picked);
    return inlineFood() ? servingOf(declaredServing(foodValues())) : null;
  });

  /** Sin porción del envase no hay porciones que contar: la comida se registra en gramos. */
  const portionBasis = computed<PortionBasis>(() =>
    chosenBasis() === PORTION_BASIS.PORTIONS && packaging() === null ? PORTION_BASIS.GRAMS : chosenBasis());

  /** El monto que quedó fijo al cambiar de base: la fracción redondeada no lo puede mover. */
  const switched = signal<PortionSwitch | null>(null);

  /**
   * Lo único que se registra: los gramos. Mientras la base activa no se toque, el monto es el que se
   * midió antes del cambio de base; al escribir en la base activa vuelve a salir de lo escrito.
   */
  const grams = computed(() => {
    const value = values();
    const basis = portionBasis();
    const serving = packaging()?.grams ?? null;
    const written = basis === PORTION_BASIS.PORTIONS ? value.portions : value.grams;
    const kept = switched();
    if (kept !== null && kept.basis === basis && kept.text === written && kept.serving === serving) {
      return kept.grams;
    }
    if (basis === PORTION_BASIS.GRAMS) return parseDecimal(value.grams);
    return gramsOfPortions(parseDecimal(value.portions), serving ?? NaN);
  });

  /** Último envase válido: si el envase pierde su porción, lo medido en porciones no se pierde. */
  const lastServing = signal<number | null>(null);

  // El envase se quedó sin porción mientras se contaba en porciones: se sigue en gramos con lo medido.
  effect(() => {
    const picked = packaging();
    if (picked !== null) {
      lastServing.set(picked.grams);
      return;
    }
    const remembered = lastServing();
    if (remembered === null) return;
    lastServing.set(null);
    if (chosenBasis() !== PORTION_BASIS.PORTIONS) return;
    const { portions } = form.getRawValue();
    const kept = switched();
    // Si la fracción no se tocó, el monto medido antes del cambio de base sigue siendo el válido: la
    // fracción redondeada (0,167 de 300 g) no puede decidir los gramos que ya se habían medido (50 g).
    const measured = kept !== null && kept.basis === PORTION_BASIS.PORTIONS
      && kept.text === portions && kept.serving === remembered
      ? kept.grams
      : gramsOfPortions(parseDecimal(portions), remembered);
    chosenBasis.set(PORTION_BASIS.GRAMS);
    switched.set(null);
    form.controls.grams.setValue(Number.isFinite(measured) && measured > 0 ? formatDecimal(measured) : '');
  });

  const servingReference = computed(() => {
    const serving = packaging();
    return serving === null ? null : formatServing(serving);
  });

  const portionHint = computed(() => {
    const amount = grams();
    return portionBasis() === PORTION_BASIS.PORTIONS && amount > 0 ? `= ${formatDecimal(amount)} g` : null;
  });

  const preview = computed(() => {
    const value = values();
    const source = entry() ?? (inlineFood() ? inlineDraftFood(foodValues()) : selectedFood());
    return previewMeal({ day: value.day, meal: value.meal, grams: grams() }, source);
  });

  /** Al elegir un alimento con porción del envase se arranca en una porción, no en 100 g. */
  function choose(food: Food): void {
    selectedFood.set(food);
    switched.set(null);
    const picked = servingOf(food);
    if (picked === null) {
      chosenBasis.set(PORTION_BASIS.GRAMS);
      return;
    }
    form.controls.portions.setValue('1');
    form.controls.grams.setValue(formatDecimal(picked.grams));
    chosenBasis.set(PORTION_BASIS.PORTIONS);
  }

  /** El catálogo local gana: se elige el alimento guardado tal cual y no se escribe nada. */
  function chooseFromCode(food: Food): void {
    pendingPrefill.set(null);
    barcode.set(undefined);
    inlineFood.set(false);
    const written = form.getRawValue();
    // La cantidad que ya se escribió no se pisa: alinear la porción es una decisión aparte.
    if (written.grams.trim() === '' && written.portions.trim() === '') {
      choose(food);
      return;
    }
    selectedFood.set(food);
    switched.set(null);
  }

  /** Lo que la persona ya escribió en el alimento: un producto encontrado no lo pisa sin permiso. */
  function hasWrittenFood(): boolean {
    const value = foodForm.getRawValue();
    return [value.name, value.kcalPer100g, value.proteinPer100g, value.carbsPer100g, value.fatPer100g,
      value.servingGrams, value.servingLabel].some((text) => text.trim() !== '');
  }

  function applyPrefill(prefill: BarcodePrefill): void {
    selectedFood.set(null);
    inlineFood.set(true);
    barcode.set(prefill.gtin);
    applyProductDraft(foodForm, prefill.draft);
  }

  /**
   * El borrador del envase precarga el alimento nuevo y nada más: los gramos y las porciones que ya
   * se escribieron para la comida no se tocan, y el alimento se guarda recién con "Guardar". Si el
   * borrador pisaría un alimento que ya se está cargando, no entra: se pide reemplazarlo.
   */
  function prefillFromCode(prefill: BarcodePrefill): void {
    if (prefill.draft !== undefined && hasWrittenFood()) {
      pendingPrefill.set(prefill);
      return;
    }
    pendingPrefill.set(null);
    applyPrefill(prefill);
  }

  function replaceWithPendingPrefill(): void {
    const pending = pendingPrefill();
    if (pending === null) return;
    pendingPrefill.set(null);
    applyPrefill(pending);
  }

  /** Seguir con lo cargado no se queda con nada del producto encontrado, ni siquiera su código. */
  function keepOwnFood(): void {
    pendingPrefill.set(null);
  }

  /** Cambiar de base convierte lo escrito y fija el monto, así la cantidad no cambia de significado. */
  function usePortions(): void {
    const picked = packaging();
    if (picked === null || portionBasis() === PORTION_BASIS.PORTIONS) return;
    const current = grams();
    const text = current > 0 ? formatDecimal(portionsOfGrams(current, picked.grams)) : '';
    form.controls.portions.setValue(text);
    chosenBasis.set(PORTION_BASIS.PORTIONS);
    switched.set(current > 0 ? { basis: PORTION_BASIS.PORTIONS, text, grams: current, serving: picked.grams } : null);
  }

  function useGrams(): void {
    if (portionBasis() === PORTION_BASIS.GRAMS) return;
    const current = grams();
    const text = current > 0 ? formatDecimal(current) : '';
    form.controls.grams.setValue(text);
    chosenBasis.set(PORTION_BASIS.GRAMS);
    const serving = packaging()?.grams ?? null;
    switched.set(current > 0 ? { basis: PORTION_BASIS.GRAMS, text, grams: current, serving } : null);
  }

  return {
    today,
    form,
    foodForm,
    selectedFood,
    inlineFood,
    barcode,
    pendingPrefill,
    preview,
    grams,
    portionBasis,
    servingReference,
    portionHint,
    choose,
    chooseFromCode,
    prefillFromCode,
    replaceWithPendingPrefill,
    keepOwnFood,
    usePortions,
    useGrams,
  };
}

/** Valida la comida antes de guardar el alimento nuevo, sin persistir el borrador. */
export function validateInlineMeal(change: MealEntryChange, input: SaveFoodInput): void {
  createMealEntry(draftEntry(change, draftFood(input)));
}

function inlineDraftFood(value: NewFoodFormValue): SaveFoodInput | null {
  try {
    return newFoodInput(value);
  } catch (err) {
    if (err instanceof InvalidFoodInputError) return null;
    throw err;
  }
}

function draftFood(input: SaveFoodInput): Food {
  return createFood({ ...input, id: 'draft', updatedAt: 0 });
}

function draftEntry(change: MealEntryChange, food: Food): MealEntry {
  const { kcalPer100g, proteinPer100g, carbsPer100g, fatPer100g } = food;
  return {
    ...change, id: 'draft', foodId: food.id, foodName: food.name, updatedAt: 0,
    kcalPer100g, proteinPer100g, carbsPer100g, fatPer100g,
  };
}

function previewMeal(change: MealEntryChange, source: MealEntry | Food | SaveFoodInput | null): string | null {
  if (source === null || !(change.grams > 0 && change.grams <= MAX_MEAL_GRAMS)) return null;
  if ('foodName' in source) return formatMealPreview({ ...source, ...change });
  try {
    return formatMealPreview(draftEntry(change, 'nameKey' in source ? source : draftFood(source)));
  } catch (err) {
    if (err instanceof InvalidFoodInputError) return null;
    throw err;
  }
}
