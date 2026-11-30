import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FgButtonComponent, FgInputComponent } from '@core/shared/ui';
import { MAX_FOOD_NAME_LENGTH, type Food } from '../../domain/food.entity';
import { isGtin, normalizeGtin } from '../../domain/food-barcode';
import { PRODUCT_LOOKUP_KIND, type ProductDraft, type ProductLookupResult } from '../../domain/product-lookup';
import { LookupFoodByBarcodeUseCase } from '../../domain/use-cases/lookup-food-by-barcode.use-case';
import { formatDecimal } from '../format/food-format';
import { NUTRIENT_BASIS } from '../format/food-portion';
import type { NewFoodForm } from './new-food-fields.component';

type LookupKind = (typeof PRODUCT_LOOKUP_KIND)[keyof typeof PRODUCT_LOOKUP_KIND];

/** Clave del estado de navegación con el que la búsqueda del catálogo abre el formulario. */
export const BARCODE_PREFILL_KEY = 'barcodePrefill';

/**
 * Lo que se precarga cuando el código no estaba en el catálogo: el código válido que se escribió y,
 * si el proveedor lo encontró, su borrador. Sin borrador es la carga manual con el código puesto.
 * Nunca es un alimento: nada de esto se guarda hasta que la persona lo confirma.
 */
export interface BarcodePrefill {
  readonly gtin?: string;
  readonly draft?: ProductDraft;
}

const MESSAGE: Record<LookupKind, string> = {
  [PRODUCT_LOOKUP_KIND.LOCAL]: 'Ya lo tenés en tu catálogo.',
  [PRODUCT_LOOKUP_KIND.REMOTE]:
    'Encontramos el producto en Open Food Facts. Revisá los datos y guardalo con Guardar.',
  [PRODUCT_LOOKUP_KIND.NOT_FOUND]: 'Ese código no está en Open Food Facts. Cargá el alimento a mano.',
  [PRODUCT_LOOKUP_KIND.NETWORK]: 'No pudimos buscar el código: no hay conexión. Cargá el alimento a mano.',
  [PRODUCT_LOOKUP_KIND.PROVIDER]:
    'No pudimos buscar el código: el proveedor no respondió bien. Cargá el alimento a mano.',
  [PRODUCT_LOOKUP_KIND.INVALID_CODE]: 'Ese código no es válido: tiene que tener 8, 12 o 13 dígitos.',
};

/** Los finales que dejan seguir cargando el alimento a mano. */
const MANUAL_KINDS: readonly LookupKind[] = [
  PRODUCT_LOOKUP_KIND.NOT_FOUND,
  PRODUCT_LOOKUP_KIND.NETWORK,
  PRODUCT_LOOKUP_KIND.PROVIDER,
  PRODUCT_LOOKUP_KIND.INVALID_CODE,
];

/** Un código que no es un GTIN no deja nada que conservar: no se acomoda ni se completa. */
const ERROR_KINDS: readonly LookupKind[] = [
  PRODUCT_LOOKUP_KIND.NETWORK,
  PRODUCT_LOOKUP_KIND.PROVIDER,
  PRODUCT_LOOKUP_KIND.INVALID_CODE,
];

/** El nombre del alimento a partir de lo que dice el envase; si no entra con la marca, queda el nombre. */
export function foodNameFromDraft(draft: ProductDraft | undefined): string | undefined {
  if (draft === undefined) return undefined;
  const name = draft.name?.trim();
  const brands = draft.brands?.trim();
  const hasName = name !== undefined && name !== '';
  const hasBrands = brands !== undefined && brands !== '';
  if (!hasName) return hasBrands ? brands : undefined;
  if (!hasBrands) return name;
  const withBrand = `${name} (${brands})`;
  return withBrand.length <= MAX_FOOD_NAME_LENGTH ? withBrand : name;
}

/**
 * Precarga lo que el envase dice y nada más: lo que falta queda vacío para completarlo a mano y no
 * se pisa lo que la persona ya había escrito (ni los gramos y la porción de la comida, que no están
 * acá). Los valores del borrador ya son cada 100 g, la forma canónica del alimento, así que la base
 * vuelve a esa forma: leídos por porción dirían otra cosa.
 */
export function applyProductDraft(form: NewFoodForm, draft: ProductDraft | undefined): void {
  if (draft === undefined) return;
  const controls = form.controls;
  const name = foodNameFromDraft(draft);
  if (name !== undefined) controls.name.setValue(name);
  if (draft.kcalPer100g !== undefined) controls.kcalPer100g.setValue(formatDecimal(draft.kcalPer100g));
  if (draft.proteinPer100g !== undefined) controls.proteinPer100g.setValue(formatDecimal(draft.proteinPer100g));
  if (draft.carbsPer100g !== undefined) controls.carbsPer100g.setValue(formatDecimal(draft.carbsPer100g));
  if (draft.fatPer100g !== undefined) controls.fatPer100g.setValue(formatDecimal(draft.fatPer100g));
  const hasNutrients = [draft.kcalPer100g, draft.proteinPer100g, draft.carbsPer100g, draft.fatPer100g]
    .some((value) => value !== undefined);
  if (hasNutrients) controls.nutrientBasis.setValue(NUTRIENT_BASIS.PER_100G);
  if (draft.servingGrams !== undefined) controls.servingGrams.setValue(formatDecimal(draft.servingGrams));
  if (draft.servingLabel !== undefined) controls.servingLabel.setValue(draft.servingLabel);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null;
}

function readNumber(raw: unknown): number | undefined {
  return typeof raw === 'number' && Number.isFinite(raw) ? raw : undefined;
}

function readText(raw: unknown): string | undefined {
  return typeof raw === 'string' ? raw : undefined;
}

/** Del borrador del estado de navegación solo se toma lo que tiene la forma que el formulario espera. */
function readDraft(raw: unknown): ProductDraft | undefined {
  const record = asRecord(raw);
  if (record === null) return undefined;
  return {
    ...(readText(record['name']) === undefined ? {} : { name: readText(record['name']) }),
    ...(readText(record['brands']) === undefined ? {} : { brands: readText(record['brands']) }),
    ...(readNumber(record['kcalPer100g']) === undefined ? {} : { kcalPer100g: readNumber(record['kcalPer100g']) }),
    ...(readNumber(record['proteinPer100g']) === undefined ? {} : { proteinPer100g: readNumber(record['proteinPer100g']) }),
    ...(readNumber(record['carbsPer100g']) === undefined ? {} : { carbsPer100g: readNumber(record['carbsPer100g']) }),
    ...(readNumber(record['fatPer100g']) === undefined ? {} : { fatPer100g: readNumber(record['fatPer100g']) }),
    ...(readNumber(record['servingGrams']) === undefined ? {} : { servingGrams: readNumber(record['servingGrams']) }),
    ...(readText(record['servingLabel']) === undefined ? {} : { servingLabel: readText(record['servingLabel']) }),
  };
}

function hasDraft(draft: ProductDraft | undefined): boolean {
  return draft !== undefined && Object.keys(draft).length > 0;
}

/** Lo que dejó la búsqueda del catálogo en el estado de navegación, ya sin nada inventado. */
export function readBarcodePrefill(state: unknown): BarcodePrefill | undefined {
  const record = asRecord(asRecord(state)?.[BARCODE_PREFILL_KEY]);
  if (record === null) return undefined;
  const gtin = readText(record['gtin']);
  const draft = readDraft(record['draft']);
  if (gtin === undefined && !hasDraft(draft)) return undefined;
  return { ...(gtin === undefined ? {} : { gtin }), ...(hasDraft(draft) ? { draft } : {}) };
}

/**
 * Entrada numérica del código del envase, compartida por el catálogo y el alta de la comida. Busca
 * con el caso de uso de T2 (el catálogo local primero y, solo si no está, el proveedor) y no escribe
 * nada: lo que encuentra lo emite y quien la usa decide. La cámara de Android llega en T4.
 */
@Component({
  selector: 'fg-barcode-lookup',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, FgInputComponent, FgButtonComponent],
  template: `
    <div class="flex flex-col gap-3">
      <div class="flex items-end gap-2">
        <div class="flex-1">
          <fg-input label="Código de barras" inputmode="numeric" [tabularNums]="true" [formControl]="code"
            (keydown.enter)="search($event)" />
        </div>
        <button type="button" fg-button variant="secondary" size="md" (click)="search()">
          Buscar
        </button>
      </div>
      <p class="t-body-sm text-ink-2">Los números del envase. Se busca en tu catálogo y, si no está, en Open Food Facts.</p>
      @if (notice(); as message) {
        <p
          class="t-body-sm"
          [class]="failed() ? 'text-danger' : 'text-ink-2'"
          [attr.role]="failed() ? 'alert' : 'status'"
          aria-live="polite"
        >
          {{ message }}
        </p>
      }
      @if (manualAvailable()) {
        <button type="button" fg-button (click)="startManual()">Cargar el alimento a mano</button>
      }
    </div>
  `,
})
export class BarcodeLookupComponent {
  private readonly lookup = inject(LookupFoodByBarcodeUseCase);

  /** El alimento que ya está en el catálogo: se usa tal cual, con las correcciones del usuario. */
  readonly existing = output<Food>();
  /** Un alimento a cargar a mano: con el borrador del envase o solo con el código que se escribió. */
  readonly prefill = output<BarcodePrefill>();
  /**
   * Lo que se había propuesto ya no vale: se corrigió el código o arrancó otra búsqueda. Quien la usa
   * borra lo suyo; acá no hay nada guardado que borrar.
   */
  readonly discarded = output<void>();

  // Reactive forms, no `ngModel`: NgModel arrastra código de `@angular/forms` al bundle inicial.
  protected readonly code = new FormControl('', { nonNullable: true });
  protected readonly isSearching = signal(false);
  private readonly result = signal<ProductLookupResult | null>(null);
  /** Cada búsqueda nueva invalida la anterior: una respuesta vieja no pisa lo que ya se está editando. */
  private sequence = 0;
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    // Corregir el código también invalida la consulta en camino: su respuesta ya no es de esto.
    this.code.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.discard());
  }

  protected readonly notice = computed(() => {
    if (this.isSearching()) return 'Buscando el código...';
    const result = this.result();
    return result === null ? null : MESSAGE[result.kind];
  });
  protected readonly failed = computed(() => {
    const result = this.result();
    return result !== null && ERROR_KINDS.includes(result.kind);
  });
  protected readonly manualAvailable = computed(() => {
    const result = this.result();
    return result !== null && MANUAL_KINDS.includes(result.kind);
  });

  /** El GTIN válido que se escribió, normalizado; en un código inválido no hay nada que conservar. */
  private writtenGtin(): string | undefined {
    const gtin = normalizeGtin(this.code.value);
    return isGtin(gtin) ? gtin : undefined;
  }

  /** La respuesta que estaba en camino se descarta junto con lo que mostraba, y se avisa. */
  private discard(): void {
    this.sequence += 1;
    this.isSearching.set(false);
    this.result.set(null);
    this.discarded.emit();
  }

  /**
   * Busca con el código escrito. Con Enter cancela el envío nativo del formulario que lo contiene: en
   * el alta de la comida ese envío es "Guardar" y buscar nunca puede guardar una comida.
   */
  protected async search(event?: Event): Promise<void> {
    event?.preventDefault();
    // Una búsqueda nueva invalida lo que la anterior había propuesto, aunque todavía no haya llegado.
    this.discard();
    const token = ++this.sequence;
    this.isSearching.set(true);
    let result: ProductLookupResult;
    try {
      result = await this.lookup.execute(this.code.value);
    } catch {
      // El caso de uso no escribe y sus fallas ya vienen clasificadas: acá solo queda no romper la pantalla.
      result = { kind: PRODUCT_LOOKUP_KIND.PROVIDER };
    }
    // Llegó tarde: hay otra búsqueda en curso o ya mostró su resultado.
    if (token !== this.sequence) return;
    this.isSearching.set(false);
    this.result.set(result);
    if (result.kind === PRODUCT_LOOKUP_KIND.LOCAL) this.existing.emit(result.food);
    if (result.kind === PRODUCT_LOOKUP_KIND.REMOTE) this.prefill.emit({ gtin: result.gtin, draft: result.draft });
  }

  /** La carga manual se queda con el código válido ya escrito, para no volver a tipearlo. */
  protected startManual(): void {
    const gtin = this.writtenGtin();
    this.prefill.emit(gtin === undefined ? {} : { gtin });
  }
}
