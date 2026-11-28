import { computed, inject, signal, type Signal } from '@angular/core';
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
import { createNewFoodForm, newFoodInput } from '../components/new-food-fields.component';
import { parseDecimal } from '../format/food-format';
import { defaultMeal, formatMealPreview } from '../format/meal-format';

export function createMealFormDraft(query: ParamMap, entry: Signal<MealEntry | null>) {
  const now = new Date();
  const today = localDayId(now);
  const requestedDay = query.get('day');
  const day = requestedDay !== null && isDayId(requestedDay) && requestedDay <= today ? requestedDay : today;
  const meal = MEALS.find((meal) => meal === query.get('meal')) ?? defaultMeal(now.getHours());
  const form = inject(FormBuilder).nonNullable.group({ day, meal, grams: '' });
  const foodForm = createNewFoodForm();
  const selectedFood = signal<Food | null>(null);
  const inlineFood = signal(false);
  const values = toSignal(form.valueChanges.pipe(map(() => form.getRawValue())), { initialValue: form.getRawValue() });
  const foodValues = toSignal(foodForm.valueChanges.pipe(map(() => foodForm.getRawValue())), {
    initialValue: foodForm.getRawValue(),
  });
  const preview = computed(() => {
    const value = values();
    const source = entry() ?? (inlineFood() ? newFoodInput(foodValues()) : selectedFood());
    return previewMeal({ ...value, grams: parseDecimal(value.grams) }, source);
  });
  return { today, form, foodForm, selectedFood, inlineFood, preview };
}

/** Valida la comida antes de guardar el alimento nuevo, sin persistir el borrador. */
export function validateInlineMeal(change: MealEntryChange, input: SaveFoodInput): void {
  createMealEntry(draftEntry(change, draftFood(input)));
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
