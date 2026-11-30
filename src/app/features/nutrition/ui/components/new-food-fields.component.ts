import { ChangeDetectionStrategy, Component, computed, input, signal, type OnChanges, type OnDestroy } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { FgButtonComponent, FgInputComponent } from '@core/shared/ui';
import type { Subscription } from 'rxjs';
import { InvalidFoodInputError } from '../../domain/food.entity';
import type { SaveFoodInput } from '../../domain/use-cases/save-food.use-case';
import { formatDecimal, formatFoodNutrients, parseDecimal } from '../format/food-format';
import {
  NUTRIENT_BASIS,
  per100gFromServing,
  perServingFrom100g,
  servingOf,
  type NutrientAmounts,
  type NutrientBasis,
} from '../format/food-portion';

const NUTRIENTS = [
  { key: 'kcal', control: 'kcalPer100g', label: 'Calorías (kcal)' },
  { key: 'protein', control: 'proteinPer100g', label: 'Proteína (g)' },
  { key: 'carbs', control: 'carbsPer100g', label: 'Carbohidratos (g)' },
  { key: 'fat', control: 'fatPer100g', label: 'Grasas (g)' },
] as const;

type NutrientKey = (typeof NUTRIENTS)[number]['key'];

/** Los cuatro valores escritos tal cual, con la clave con la que se guardan. */
type NutrientTexts = Record<NutrientKey, string>;

/** Lo que se escribió al pasar a porciones, con el canónico exacto que había detrás de cada campo. */
interface BasisSwitch {
  readonly basis: NutrientBasis;
  readonly texts: NutrientTexts;
  readonly canonical: NutrientAmounts;
  readonly serving: number;
}

export function createNewFoodForm() {
  const blank = () => new FormControl('', { nonNullable: true });
  return new FormGroup({
    name: blank(),
    // Solo dice cómo se leen los cuatro valores en pantalla: lo guardado es siempre cada 100 g.
    nutrientBasis: new FormControl<NutrientBasis>(NUTRIENT_BASIS.PER_100G, { nonNullable: true }),
    kcalPer100g: blank(),
    proteinPer100g: blank(),
    carbsPer100g: blank(),
    fatPer100g: blank(),
    servingGrams: blank(),
    servingLabel: blank(),
  });
}

export type NewFoodForm = ReturnType<typeof createNewFoodForm>;
export type NewFoodFormValue = ReturnType<NewFoodForm['getRawValue']>;

/** Gramos de la porción escritos a mano: vacío es "el envase no lo dice", nunca cero. */
function servingGramsOfText(text: string): number | undefined {
  return text.trim() === '' ? undefined : parseDecimal(text);
}

/** La porción del envase que declara lo que se está escribiendo, con la misma regla que el dominio. */
export function declaredServing(value: NewFoodFormValue): { servingGrams?: number; servingLabel?: string } {
  return { servingGrams: servingGramsOfText(value.servingGrams), servingLabel: value.servingLabel };
}

/** Los cuatro valores tal como están escritos, en la base elegida. */
function writtenTexts(value: NewFoodFormValue): NutrientTexts {
  return {
    kcal: value.kcalPer100g,
    protein: value.proteinPer100g,
    carbs: value.carbsPer100g,
    fat: value.fatPer100g,
  };
}

function writtenNutrients(value: NewFoodFormValue): NutrientAmounts {
  const texts = writtenTexts(value);
  return {
    kcal: parseDecimal(texts.kcal),
    protein: parseDecimal(texts.protein),
    carbs: parseDecimal(texts.carbs),
    fat: parseDecimal(texts.fat),
  };
}

function asInputFields({ kcal, protein, carbs, fat }: NutrientAmounts) {
  return { kcalPer100g: kcal, proteinPer100g: protein, carbsPer100g: carbs, fatPer100g: fat };
}

function text(value: number): string {
  return Number.isFinite(value) ? formatDecimal(value) : '';
}

function asTexts(values: NutrientAmounts): NutrientTexts {
  return { kcal: text(values.kcal), protein: text(values.protein), carbs: text(values.carbs), fat: text(values.fat) };
}

/** Los valores en la forma canónica de 100 g; el envase puede venir escrito por porción. */
function canonicalNutrients(value: NewFoodFormValue): NutrientAmounts {
  const written = writtenNutrients(value);
  if (value.nutrientBasis === NUTRIENT_BASIS.PER_100G) return written;
  const serving = servingOf(declaredServing(value));
  if (serving === null) {
    throw new InvalidFoodInputError('para cargar los valores por porción, poné los gramos de la porción');
  }
  return per100gFromServing(written, serving.grams);
}

/**
 * Lo que se guarda: siempre cada 100 g. Los campos del envase van presentes aunque estén vacíos,
 * porque así se borra una porción que ya no corresponde (D9). El código de barras no aparece acá:
 * editar el resto del alimento nunca lo pisa.
 */
export function newFoodInput(value: NewFoodFormValue): SaveFoodInput {
  return {
    name: value.name,
    ...asInputFields(canonicalNutrients(value)),
    servingGrams: servingGramsOfText(value.servingGrams),
    servingLabel: value.servingLabel.trim(),
  };
}

@Component({
  selector: 'fg-new-food-fields',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, FgInputComponent, FgButtonComponent],
  template: `
    <div [formGroup]="form()" class="flex flex-col gap-4">
      <fg-input label="Nombre" formControlName="name" required />

      <fieldset class="flex flex-col gap-3">
        <legend class="t-caption text-ink-2 mb-1.5">{{ legend() }}</legend>
        <div class="flex gap-2" role="group" aria-label="Base de los valores">
          <button
            type="button"
            fg-button
            size="sm"
            [variant]="perServing() ? 'secondary' : 'primary'"
            [attr.aria-pressed]="!perServing()"
            [disabled]="perServing() && convertServing() === null"
            (click)="useBasis(bases.PER_100G)"
          >
            Cada 100 g
          </button>
          <button
            type="button"
            fg-button
            size="sm"
            [variant]="perServing() ? 'primary' : 'secondary'"
            [attr.aria-pressed]="perServing()"
            [disabled]="serving() === null"
            (click)="useBasis(bases.PER_SERVING)"
          >
            Por porción
          </button>
        </div>
        <div class="grid grid-cols-2 gap-3">
          @for (nutrient of nutrients; track nutrient.control) {
            <fg-input [label]="nutrient.label" [formControlName]="nutrient.control"
              inputmode="decimal" [tabularNums]="true" required />
          }
        </div>
        @if (missingServing()) {
          <p class="t-body-sm text-danger">Poné los gramos de la porción para cargar los valores por porción.</p>
        }
        @if (equivalent(); as text) {
          <p class="t-body-sm text-ink-2 tabular-nums">{{ text }}</p>
        }
      </fieldset>

      <fieldset class="flex flex-col gap-3">
        <legend class="t-caption text-ink-2 mb-1.5">Porción del envase (opcional)</legend>
        <div class="grid grid-cols-2 gap-3">
          <fg-input label="Porción del envase (g)" formControlName="servingGrams"
            inputmode="decimal" [tabularNums]="true" />
          <fg-input label="Medida casera" formControlName="servingLabel" />
        </div>
        <p class="t-body-sm text-ink-2">Los gramos y la medida casera, tal como los escribe el envase: 30 g = 2 galletitas.</p>
      </fieldset>
    </div>
  `,
})
export class NewFoodFieldsComponent implements OnChanges, OnDestroy {
  readonly form = input.required<NewFoodForm>();

  /** Lo último que se escribió: el legend, la base y la ayuda siguen el formulario, no una copia. */
  private readonly written = signal<NewFoodFormValue | null>(null);
  /**
   * Los últimos gramos de porción válidos. Si el envase se queda sin ellos, volver a los valores cada
   * 100 g sigue siendo posible: son los gramos con los que se escribieron los valores por porción.
   */
  private readonly lastServing = signal<number | null>(null);
  private subscription: Subscription | null = null;

  protected readonly nutrients = NUTRIENTS;
  protected readonly bases = NUTRIENT_BASIS;

  /**
   * Lo que se escribió al pasar a valores por porción, por campo, con el canónico exacto que había
   * detrás: un campo que sigue con el mismo texto no se editó y vuelve a su canónico sin redondear.
   */
  private readonly switched = signal<BasisSwitch | null>(null);

  protected readonly perServing = computed(() => this.current().nutrientBasis === NUTRIENT_BASIS.PER_SERVING);
  protected readonly serving = computed(() => servingOf(declaredServing(this.current())));
  protected readonly missingServing = computed(() => this.perServing() && this.serving() === null);
  /** Con qué gramos se puede convertir ahora: los que dice el envase o los últimos que dijo. */
  protected readonly convertServing = computed(() => this.serving()?.grams ?? this.lastServing());
  protected readonly legend = computed(() => {
    if (!this.perServing()) return 'Valores cada 100 g';
    const serving = this.serving();
    return serving === null ? 'Valores por porción' : `Valores por porción (${formatDecimal(serving.grams)} g)`;
  });
  protected readonly equivalent = computed(() => {
    const serving = this.serving();
    const written = writtenNutrients(this.current());
    if (!this.perServing() || serving === null) return null;
    const complete = [written.kcal, written.protein, written.carbs, written.fat].every((value) => Number.isFinite(value));
    if (!complete) return null;
    const per100g = per100gFromServing(written, serving.grams);
    return `Equivale a ${formatFoodNutrients(asInputFields(per100g))}`;
  });

  ngOnChanges(): void {
    const form = this.form();
    this.remember(form.getRawValue());
    this.subscription?.unsubscribe();
    this.subscription = form.valueChanges.subscribe(() => this.remember(form.getRawValue()));
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
  }

  private current(): NewFoodFormValue {
    return this.written() ?? this.form().getRawValue();
  }

  private remember(value: NewFoodFormValue): void {
    this.written.set(value);
    const serving = servingOf(declaredServing(value));
    if (serving !== null) this.lastServing.set(serving.grams);
  }

  /**
   * Cambia la base convirtiendo lo escrito, así el número que se ve nunca cambia de significado: con
   * los últimos gramos de porción válidos se puede volver a cada 100 g aunque el envase ya no los diga.
   * Al volver, cada campo que no se editó recupera su canónico exacto: ir y venir no lo mueve.
   */
  protected useBasis(basis: NutrientBasis): void {
    const value = this.current();
    const grams = this.convertServing();
    if (basis === value.nutrientBasis || grams === null) return;
    if (basis === NUTRIENT_BASIS.PER_SERVING) {
      const canonical = writtenNutrients(value);
      const shown = asTexts(perServingFrom100g(canonical, grams));
      this.writeNutrients(shown);
      this.setBasis(basis);
      this.switched.set({ basis, texts: shown, canonical, serving: grams });
      return;
    }
    const previous = this.switched();
    // Solo sirve el recuerdo de la misma porción: si la masa cambió, la conversión visible manda.
    const kept = previous !== null && previous.basis === NUTRIENT_BASIS.PER_SERVING && previous.serving === grams
      ? previous
      : null;
    const texts = writtenTexts(value);
    const converted = per100gFromServing(writtenNutrients(value), grams);
    const pick = (key: NutrientKey, fallback: number): number =>
      kept !== null && texts[key] === kept.texts[key] ? kept.canonical[key] : fallback;
    this.writeNutrients(asTexts({
      kcal: pick('kcal', converted.kcal),
      protein: pick('protein', converted.protein),
      carbs: pick('carbs', converted.carbs),
      fat: pick('fat', converted.fat),
    }));
    this.switched.set(null);
    this.setBasis(basis);
  }

  private writeNutrients(texts: NutrientTexts): void {
    const controls = this.form().controls;
    controls.kcalPer100g.setValue(texts.kcal);
    controls.proteinPer100g.setValue(texts.protein);
    controls.carbsPer100g.setValue(texts.carbs);
    controls.fatPer100g.setValue(texts.fat);
  }

  private setBasis(basis: NutrientBasis): void {
    this.form().controls.nutrientBasis.setValue(basis);
  }
}
