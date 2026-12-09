import { afterNextRender, ChangeDetectionStrategy, Component, computed, ElementRef, inject, Injector, OnInit, signal, viewChild } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { UpNavigationService } from '@shell/navigation/up-navigation.service';
import { FgButtonComponent, FgCardComponent, FgInputComponent, FgPageHeaderComponent } from '@core/shared/ui';
import { localDayId } from '@features/health/domain/local-day';
import type { Food } from '../../domain/food.entity';
import { MEALS, type MealEntry } from '../../domain/meal-entry.entity';
import { MealEntryNotFoundError } from '../../domain/meal-entry.repository';
import { DeleteMealEntryUseCase } from '../../domain/use-cases/delete-meal-entry.use-case';
import { GetMealEntryUseCase } from '../../domain/use-cases/get-meal-entry.use-case';
import { ListFoodsUseCase } from '../../domain/use-cases/list-foods.use-case';
import { LogMealUseCase } from '../../domain/use-cases/log-meal.use-case';
import { LogPlateUseCase } from '../../domain/use-cases/log-plate.use-case';
import { SaveFoodUseCase } from '../../domain/use-cases/save-food.use-case';
import { UpdateMealEntryUseCase } from '../../domain/use-cases/update-meal-entry.use-case';
import { FoodPickerComponent } from '../components/food-picker.component';
import { PlateLogComponent, type PlateLogChoice } from '../components/plate-log.component';
import { BarcodeLookupComponent, type BarcodePrefill } from '../components/barcode-lookup.component';
import { newFoodInput, NewFoodFieldsComponent } from '../components/new-food-fields.component';
import { formatDecimal, formatFoodNutrients } from '../format/food-format';
import { PORTION_BASIS } from '../format/food-portion';
import { MEAL_LABELS } from '../format/meal-format';
import { nutritionDayQuery } from '../nutrition-day-query';
import { createMealFormDraft, validateInlineMeal } from './meal-form-draft';

@Component({
  selector: 'fg-meal-form-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule, FoodPickerComponent, BarcodeLookupComponent, NewFoodFieldsComponent, FgPageHeaderComponent,
    FgCardComponent, FgInputComponent, FgButtonComponent, PlateLogComponent,
  ],
  templateUrl: './meal-form.page.html',
})
export class MealFormPage implements OnInit {
  private readonly route = inject(ActivatedRoute).snapshot;
  private readonly navigation = inject(UpNavigationService);
  private readonly listFoods = inject(ListFoodsUseCase);
  private readonly saveFood = inject(SaveFoodUseCase);
  private readonly getEntry = inject(GetMealEntryUseCase);
  private readonly logMeal = inject(LogMealUseCase);
  private readonly logPlate = inject(LogPlateUseCase);
  private readonly updateEntry = inject(UpdateMealEntryUseCase);
  private readonly deleteEntry = inject(DeleteMealEntryUseCase);

  private readonly injector = inject(Injector);
  private readonly gramsField = viewChild<unknown, ElementRef<HTMLElement>>('gramsField', { read: ElementRef });
  private readonly newFoodFields = viewChild<unknown, ElementRef<HTMLElement>>('newFoodFields', { read: ElementRef });

  protected readonly editingId = this.route.paramMap.get('id');
  protected readonly meals = MEALS;
  protected readonly mealLabels = MEAL_LABELS;
  protected readonly bases = PORTION_BASIS;
  protected readonly formatNutrients = formatFoodNutrients;
  protected readonly foods = signal<Food[] | null>(null);
  protected readonly entry = signal<MealEntry | null>(null);
  protected readonly isLoading = signal(true);
  protected readonly isReady = computed(() => this.foods() !== null || this.entry() !== null);
  protected readonly isBusy = signal(false);
  protected readonly formError = signal<string | null>(null);
  /** Agregar un plato guardado en vez de un alimento suelto. */
  protected readonly plateMode = signal(false);
  protected readonly draft = createMealFormDraft(this.route.queryParamMap, this.entry);

  ngOnInit(): void {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      if (this.editingId === null) this.foods.set(await this.listFoods.execute());
      else {
        const entry = await this.getEntry.execute(this.editingId);
        if (entry === null) throw new MealEntryNotFoundError();
        // Los gramos se editan tal como se guardaron: la porción del catálogo no los vuelve a resolver.
        this.draft.form.setValue({
          day: entry.day, meal: entry.meal, grams: formatDecimal(entry.grams), portions: '',
        });
        this.entry.set(entry);
      }
    } catch (err) {
      this.formError.set(err instanceof Error ? err.message : 'No se pudo cargar el formulario.');
    } finally {
      this.isLoading.set(false);
    }
  }

  /** Un alimento con porción del envase arranca en una porción; el resto, en gramos. */
  protected onChosen(food: Food): void {
    this.draft.choose(food);
  }

  /** El código que ya está en el catálogo elige ese alimento: no se reescribe ni se duplica. */
  protected onCodeFood(food: Food): void {
    this.draft.chooseFromCode(food);
  }

  /** Un borrador del envase (o el código para completar a mano) entra al formulario, no a la base. */
  protected onCodePrefill(prefill: BarcodePrefill): void {
    this.draft.prefillFromCode(prefill);
  }

  /** Corregir el código o lanzar otra búsqueda deja sin efecto lo que estaba esperando. */
  protected onCodeDiscarded(): void {
    this.draft.discardPending();
  }

  protected onNewFood(): void {
    this.draft.discardPending();
    this.draft.selectedFood.set(null);
    this.draft.inlineFood.set(true);
    afterNextRender(() => {
      this.newFoodFields()?.nativeElement.querySelector('input')?.focus();
    }, { injector: this.injector });
  }

  protected useGrams(): void {
    if (this.draft.portionBasis() === PORTION_BASIS.GRAMS) return;
    this.draft.useGrams();
    afterNextRender(() => {
      const input = this.gramsField()?.nativeElement.querySelector('input');
      input?.focus();
      input?.select();
    }, { injector: this.injector });
  }

  protected onSubmit(): void {
    void this.commit(() => this.save(), 'No se pudo guardar la comida.');
  }

  private async save(): Promise<void> {
    const { form, foodForm, selectedFood, inlineFood, grams, barcode } = this.draft;
    const { day, meal } = form.getRawValue();
    if (day > localDayId(new Date())) throw new Error('La fecha no puede ser futura.');
    const change = { day, meal, grams: grams() };
    if (this.editingId !== null) {
      await this.updateEntry.execute(this.editingId, change);
      return;
    }
    let food = selectedFood();
    if (inlineFood()) {
      const code = barcode();
      const input = { ...newFoodInput(foodForm.getRawValue()), ...(code === undefined ? {} : { gtin: code }) };
      validateInlineMeal(change, input);
      food = await this.saveFood.execute(input);
    }
    if (food === null) throw new Error('Elegí un alimento.');
    await this.logMeal.execute({ ...change, food });
  }

  protected onLogPlate(choice: PlateLogChoice): void {
    void this.commit(() => this.logChosenPlate(choice), 'No se pudo registrar el plato.');
  }

  private async logChosenPlate(choice: PlateLogChoice): Promise<void> {
    const { day, meal } = this.draft.form.getRawValue();
    if (day > localDayId(new Date())) throw new Error('La fecha no puede ser futura.');
    if (choice.plateId === '') throw new Error('Elegí un plato.');
    await this.logPlate.execute({ ...choice, day, meal });
  }

  protected onDelete(): void {
    const id = this.editingId;
    if (id !== null) void this.commit(() => this.deleteEntry.execute(id), 'No se pudo borrar la comida.');
  }

  private async commit(action: () => Promise<void>, fallback: string): Promise<void> {
    if (!this.isReady() || this.isBusy()) return;
    this.isBusy.set(true);
    this.formError.set(null);
    try {
      await action();
      const day = this.draft.form.controls.day.value;
      await this.navigation.up({ day: nutritionDayQuery(day, this.draft.today) });
    } catch (err) {
      this.formError.set(err instanceof Error ? err.message : fallback);
    } finally {
      this.isBusy.set(false);
    }
  }

  protected back(): Promise<boolean> { return this.navigation.up(); }
}
