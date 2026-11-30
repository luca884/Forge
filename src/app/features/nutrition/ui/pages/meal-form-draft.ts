import { computed, effect, inject, signal, type Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder } from '@angular/forms';
import type { ParamMap } from '@angular/router';
import { isDayId } from '@features/health/domain/health-day.entity';
import { localDayId } from '@features/health/domain/local-day';
import { map } from 'rxjs';
import { createFood, InvalidFoodInputError, type Food } from '../../domain/food.entity';
import { createMealEntry, MAX_MEAL_GRAMS, MEALS, type MealEntry } from '../../domain/meal-entry.entity';
import type { ProductDraft } from '../../domain/product-lookup';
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

/** De dónde viene lo que el código propone y que todavía no se aplicó: el aviso lo nombra. */
export const CODE_PROPOSAL = {
  PRODUCT: 'product',
  CODE: 'code',
  CATALOG: 'catalog',
} as const;

export type CodeProposalKind = (typeof CODE_PROPOSAL)[keyof typeof CODE_PROPOSAL];

/** Un producto encontrado o el código de la carga manual: reemplazarían lo que ya se escribió. */
interface PendingPrefillProposal {
  readonly kind: typeof CODE_PROPOSAL.PRODUCT | typeof CODE_PROPOSAL.CODE;
  readonly prefill: BarcodePrefill;
}

/** Un alimento que ya está en el catálogo: elegirlo reemplazaría lo que ya se está cargando. */
interface PendingCatalogProposal {
  readonly kind: typeof CODE_PROPOSAL.CATALOG;
  readonly food: Food;
}

export type PendingCodeProposal = PendingPrefillProposal | PendingCatalogProposal;

/** La cantidad escrita para la comida, medida en gramos antes de que cambie el producto. */
interface WrittenAmount {
  readonly written: boolean;
  readonly grams: number;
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
  /** Lo que el código propone y reemplazaría lo escrito: espera la decisión de la persona. */
  const pendingCode = signal<PendingCodeProposal | null>(null);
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
    pendingCode.set(null);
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

  /** La cantidad ya medida queda en gramos: la porción del producto que llega no la reinterpreta. */
  function pinGrams(measured: number): void {
    switched.set(null);
    chosenBasis.set(PORTION_BASIS.GRAMS);
    form.controls.grams.setValue(measured > 0 ? formatDecimal(measured) : '');
    form.controls.portions.setValue('');
  }

  /** Lo escrito en la comida, ya medido en gramos con la porción que valía en ese momento. */
  function writtenAmount(): WrittenAmount {
    const value = form.getRawValue();
    const written = value.grams.trim() !== '' || value.portions.trim() !== '';
    return { written, grams: written ? grams() : 0 };
  }

  /**
   * El producto que entra no arranca con una porción si ya hay una cantidad escrita: lo medido manda.
   * Sin cantidad, un envase que declara porción arranca en una porción y el resto, en gramos.
   */
  function startAmount(draft: ProductDraft | undefined, amount: WrittenAmount): void {
    if (amount.written) {
      pinGrams(amount.grams);
      return;
    }
    const serving = servingOf(draft ?? {});
    if (serving === null) {
      pinGrams(0);
      return;
    }
    switched.set(null);
    form.controls.portions.setValue('1');
    chosenBasis.set(PORTION_BASIS.PORTIONS);
  }

  /** El alimento guardado entra tal cual: la cantidad que ya se escribió no se pisa. */
  function applyCatalogFood(food: Food): void {
    pendingCode.set(null);
    barcode.set(undefined);
    inlineFood.set(false);
    const amount = writtenAmount();
    if (!amount.written) {
      choose(food);
      return;
    }
    pinGrams(amount.grams);
    selectedFood.set(food);
  }

  /** El catálogo local gana, pero no reemplaza en silencio el alimento que se está cargando. */
  function chooseFromCode(food: Food): void {
    if (hasWrittenFood()) {
      pendingCode.set({ kind: CODE_PROPOSAL.CATALOG, food });
      return;
    }
    applyCatalogFood(food);
  }

  /** Lo que la persona ya escribió en el alimento: un producto encontrado no lo pisa sin permiso. */
  function hasWrittenFood(): boolean {
    const value = foodForm.getRawValue();
    return [value.name, value.kcalPer100g, value.proteinPer100g, value.carbsPer100g, value.fatPer100g,
      value.servingGrams, value.servingLabel].some((text) => text.trim() !== '');
  }

  /** El aviso nombra el código o el alimento que reemplazaría, para poder decidir con la información. */
  const pendingMessage = computed(() => {
    const pending = pendingCode();
    if (pending === null) return null;
    if (pending.kind === CODE_PROPOSAL.CATALOG) {
      return `Ya estás cargando un alimento. «${pending.food.name}» ya está en tu catálogo y lo reemplazaría.`;
    }
    const gtin = pending.prefill.gtin ?? '';
    if (pending.kind === CODE_PROPOSAL.CODE) {
      return `Ya estás cargando un alimento. El código ${gtin} reemplazaría el código que le habías puesto.`;
    }
    return `Ya estás cargando un alimento. El producto del código ${gtin} lo reemplazaría con sus valores y su código de barras.`;
  });

  /** El alimento en blanco: reemplazar no mezcla los valores del producto anterior. */
  function blankFoodForm(): NewFoodFormValue {
    return createNewFoodForm().getRawValue();
  }

  /** El borrador entra sin tocar la cantidad ya medida: la comida conserva sus gramos. */
  function applyPrefill(prefill: BarcodePrefill): void {
    const amount = writtenAmount();
    selectedFood.set(null);
    inlineFood.set(true);
    barcode.set(prefill.gtin);
    applyProductDraft(foodForm, prefill.draft);
    startAmount(prefill.draft, amount);
  }

  /**
   * Lo que el código trae precarga el alimento nuevo y nada más: los gramos y las porciones que ya se
   * escribieron para la comida no se tocan, y el alimento se guarda recién con "Guardar". Si pisaría
   * un alimento que ya se está cargando (o el código que se le puso), no entra: se pide reemplazarlo.
   */
  function prefillFromCode(prefill: BarcodePrefill): void {
    if (prefill.draft !== undefined && hasWrittenFood()) {
      pendingCode.set({ kind: CODE_PROPOSAL.PRODUCT, prefill });
      return;
    }
    const previous = barcode();
    if (prefill.draft === undefined && previous !== undefined && previous !== prefill.gtin) {
      pendingCode.set({ kind: CODE_PROPOSAL.CODE, prefill });
      return;
    }
    pendingCode.set(null);
    applyPrefill(prefill);
  }

  /** Reemplazar es explícito: lo escrito se va entero y queda solo lo que trae el código elegido. */
  function replaceWithPendingCode(): void {
    const pending = pendingCode();
    if (pending === null) return;
    pendingCode.set(null);
    if (pending.kind === CODE_PROPOSAL.CATALOG) {
      applyCatalogFood(pending.food);
      return;
    }
    const amount = writtenAmount();
    selectedFood.set(null);
    inlineFood.set(true);
    barcode.set(pending.prefill.gtin);
    foodForm.reset(blankFoodForm());
    applyProductDraft(foodForm, pending.prefill.draft);
    startAmount(pending.prefill.draft, amount);
  }

  /** Seguir con lo cargado no se queda con nada del producto encontrado, ni siquiera su código. */
  function keepOwnFood(): void {
    pendingCode.set(null);
  }

  /** Corregir el código o empezar otra búsqueda deja sin efecto lo que estaba esperando. */
  function discardPending(): void {
    pendingCode.set(null);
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
    pendingCode,
    pendingMessage,
    preview,
    grams,
    portionBasis,
    servingReference,
    portionHint,
    choose,
    chooseFromCode,
    prefillFromCode,
    replaceWithPendingCode,
    keepOwnFood,
    discardPending,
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
