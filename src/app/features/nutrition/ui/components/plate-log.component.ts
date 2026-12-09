import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, OnInit, output, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, FormRecord, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { FgButtonComponent, FgInputComponent } from '@core/shared/ui';
import { map } from 'rxjs';
import type { Food } from '../../domain/food.entity';
import { plateTotals } from '../../domain/plate-totals';
import type { SavedPlate } from '../../domain/saved-plate.entity';
import { ListSavedPlatesUseCase } from '../../domain/use-cases/list-saved-plates.use-case';
import { formatDecimal, parseDecimal } from '../format/food-format';
import { formatConsumed } from '../format/nutrition-day-format';
import { MISSING_FOOD_LABEL, MISSING_FOOD_WARNING } from '../format/plate-format';
import { PlateItemFieldsComponent, type PlateItemRow } from './plate-item-fields.component';

/** Lo que se registra del plato: el factor, o los gramos de cada ingrediente si se tocó alguno. */
export interface PlateLogChoice {
  readonly plateId: string;
  readonly factor?: number;
  readonly grams?: Readonly<Record<string, number>>;
}

const QUICK_FACTORS = [{ label: '×½', value: '0,5' }, { label: '×1', value: '1' }, { label: '×1,5', value: '1,5' }];

/** Registrar un plato guardado: elegirlo, ajustar el factor o los gramos, y ver lo que aporta antes de guardar. */
@Component({
  selector: 'fg-plate-log',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, FgButtonComponent, FgInputComponent, PlateItemFieldsComponent],
  templateUrl: './plate-log.component.html',
})
export class PlateLogComponent implements OnInit {
  private readonly listPlates = inject(ListSavedPlatesUseCase);
  private readonly destroyRef = inject(DestroyRef);

  readonly foods = input.required<readonly Food[]>();
  readonly busy = input(false);
  readonly save = output<PlateLogChoice>();

  protected readonly quickFactors = QUICK_FACTORS;
  protected readonly missingWarning = MISSING_FOOD_WARNING;
  protected readonly plates = signal<SavedPlate[] | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly form = new FormGroup({
    plateId: new FormControl('', { nonNullable: true }),
    factor: new FormControl('1', { nonNullable: true }),
  });
  /** Un campo de gramos por ingrediente del plato elegido. */
  protected readonly grams = new FormRecord<FormControl<string>>({});
  private readonly edited = signal(false);
  private readonly gramsText = signal<Record<string, string>>({});
  protected readonly factorText = toSignal(this.form.controls.factor.valueChanges, { initialValue: '1' });
  private readonly plateId = toSignal(this.form.controls.plateId.valueChanges, { initialValue: '' });
  protected readonly plate = computed(() => this.plates()?.find(({ id }) => id === this.plateId()) ?? null);

  protected readonly rows = computed<PlateItemRow[]>(() => {
    const byId = new Map(this.foods().map((food) => [food.id, food.name]));
    return (this.plate()?.items ?? []).map(({ foodId }) => ({ foodId, label: byId.get(foodId) ?? MISSING_FOOD_LABEL }));
  });
  private readonly summary = computed(() => {
    const text = this.gramsText();
    const items = (this.plate()?.items ?? []).map(({ foodId }) => ({ foodId, grams: parseDecimal(text[foodId] ?? '') || 0 }));
    return plateTotals({ items }, this.foods());
  });
  protected readonly hasMissingFood = computed(() => this.summary().missingFoodIds.length > 0);
  protected readonly totals = computed(() => formatConsumed(this.summary().totals));

  constructor() {
    this.form.controls.plateId.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.selectPlate());
    this.form.controls.factor.valueChanges.pipe(takeUntilDestroyed()).subscribe((text) => this.applyFactor(parseDecimal(text)));
    // Solo el usuario emite acá: los gramos que pone el factor se escriben sin avisar.
    this.grams.valueChanges.pipe(map(() => this.grams.getRawValue()), takeUntilDestroyed(this.destroyRef)).subscribe((text) => {
      this.edited.set(true);
      this.gramsText.set(text);
    });
  }

  ngOnInit(): void {
    this.listPlates.execute().then((plates) => this.plates.set(plates), (err: unknown) => {
      this.plates.set([]);
      this.loadError.set(err instanceof Error ? err.message : 'No se pudieron cargar los platos.');
    });
  }

  private selectPlate(): void {
    for (const foodId of Object.keys(this.grams.controls)) this.grams.removeControl(foodId, { emitEvent: false });
    for (const { foodId } of this.plate()?.items ?? []) {
      this.grams.addControl(foodId, new FormControl('', { nonNullable: true }), { emitEvent: false });
    }
    this.form.controls.factor.setValue('1');
  }

  /** Cada ingrediente pasa a ser los gramos del plato por el factor; con un factor inválido no se toca nada. */
  private applyFactor(factor: number): void {
    this.edited.set(false);
    if (!(factor > 0)) return;
    for (const { foodId, grams } of this.plate()?.items ?? []) {
      this.grams.controls[foodId]?.setValue(formatDecimal(Math.round(grams * factor * 100) / 100), { emitEvent: false });
    }
    this.gramsText.set(this.grams.getRawValue());
  }

  protected setFactor(value: string): void {
    this.form.controls.factor.setValue(value);
  }

  protected isFactor(value: string): boolean {
    return parseDecimal(this.factorText()) === parseDecimal(value);
  }

  protected onSave(): void {
    const plateId = this.form.controls.plateId.value;
    if (!this.edited()) {
      this.save.emit({ plateId, factor: parseDecimal(this.form.controls.factor.value) });
      return;
    }
    const grams = Object.fromEntries(Object.entries(this.grams.getRawValue()).map(([foodId, text]) => [foodId, parseDecimal(text)]));
    this.save.emit({ plateId, grams });
  }
}
