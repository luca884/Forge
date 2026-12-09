import { ChangeDetectionStrategy, Component, computed, input, output, signal, viewChild, ElementRef } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FgButtonComponent } from '@core/shared/ui';
import { foodNameKey, type Food } from '../../domain/food.entity';
import { formatDecimal, formatFoodNutrients } from '../format/food-format';
import { servingOf } from '../format/food-portion';

let nextPickerId = 0;

@Component({
  selector: 'fg-food-picker',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, FgButtonComponent],
  template: `
    <section class="grid gap-1" [attr.aria-labelledby]="labelId">
      <h2 [id]="labelId" class="t-h2 text-ink">{{ adding() ? 'Ingredientes' : 'Alimento' }}</h2>
      @if (shown(); as food) {
        <div role="status" class="grid gap-1 rounded-lg bg-accent-soft px-3 py-2 break-words">
          <span class="t-micro text-ink-2">Alimento elegido</span>
          <p class="t-body font-semibold text-ink">{{ food.name }}</p>
          @if (servingOf(food) === null) {
            <p class="t-caption text-ink-2 tabular-nums">{{ formatNutrients(food) }}</p>
          }
        </div>
      }
      <button #opener type="button" fg-button variant="primary" aria-haspopup="dialog"
        [attr.aria-controls]="sheetId" (click)="open()">
        {{ adding() ? 'Agregar alimento' : shown() ? 'Cambiar alimento' : 'Elegir alimento' }}
      </button>
    </section>

    <!-- Native dialog fires cancel on Escape; click here only handles the backdrop. -->
    <!-- eslint-disable-next-line @angular-eslint/template/click-events-have-key-events -->
    <dialog #sheet [id]="sheetId" role="dialog" aria-modal="true" [attr.aria-labelledby]="titleId"
      (cancel)="$event.preventDefault(); close()" (click)="onBackdrop($event)">
      <div class="sheet-content grid gap-2 px-4 pt-2">
        <div class="mx-auto h-1 w-9 rounded-full bg-line" aria-hidden="true"></div>
        <div class="flex items-center justify-between gap-2">
          <h2 [id]="titleId" class="t-h2">Elegir alimento</h2>
          <button #closeButton type="button" class="grid size-11 shrink-0 place-items-center"
            aria-label="Cerrar selector" (click)="close()">
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" stroke-width="1.75" stroke-linecap="round">
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <label class="grid gap-1">
          <span class="t-caption text-ink-2">Buscar alimentos</span>
          <input type="search" placeholder="Nombre o marca" autocomplete="off" enterkeyhint="search"
            class="h-11 min-w-0 rounded-[10px] border border-ink-2 bg-surface px-2 t-body text-ink"
            [formControl]="search" (input)="resetScroll()" (keydown.enter)="$event.preventDefault()" />
        </label>
        <p class="t-body-sm text-ink-2" role="status">{{ resultCount() }} · Cada 100 g</p>
        <div #results class="results overflow-y-auto overscroll-y-contain border-y border-line p-1"
          role="region" aria-label="Alimentos del catálogo" tabindex="0">
          @if (filteredFoods().length) {
            <ul class="tiles grid gap-2">
              @for (food of filteredFoods(); track food.id) {
                <li class="min-w-0">
                  <button type="button" class="tile flex w-full flex-col items-start justify-between gap-1 rounded-lg border border-ink-2 bg-page p-2 text-left"
                    [attr.aria-pressed]="shown()?.id === food.id" (click)="choose(food)">
                    <span class="grid min-h-0 gap-1">
                      @if (shown()?.id === food.id) {
                        <span class="t-caption">✓ Elegido</span>
                      }
                      <strong class="tile-name t-body-sm font-semibold">{{ food.name }}</strong>
                    </span>
                    <span class="t-caption text-ink-2 tabular-nums">{{ formatDecimal(food.kcalPer100g) }} kcal</span>
                  </button>
                </li>
              }
            </ul>
          } @else {
            <div class="grid gap-1 p-4">
              @if (foods().length) {
                <strong>No hay alimentos que coincidan.</strong>
                <p class="t-body-sm text-ink-2">Probá otro nombre o marca, o cargá uno nuevo.</p>
              } @else {
                <strong>Todavía no cargaste alimentos.</strong>
                <p class="t-body-sm text-ink-2">Cargá tu primer alimento para tenerlo a mano.</p>
              }
            </div>
          }
        </div>
        @if (!adding()) {
          <button type="button" fg-button variant="secondary" (click)="startNewFood()">
            No lo encuentro: cargar alimento nuevo
          </button>
        }
      </div>
    </dialog>
  `,
  styles: `
    dialog {
      width: min(100%, 520px);
      max-width: none;
      max-height: 100dvh;
      margin: auto auto 0;
      border: 1px solid rgb(var(--color-line));
      border-radius: var(--r-2xl) var(--r-2xl) 0 0;
      background: rgb(var(--color-surface));
      color: rgb(var(--color-ink));
      box-shadow: 0 12px 32px var(--color-shadow);
      overscroll-behavior: contain;
    }
    dialog::backdrop { background: rgb(0 0 0 / .45); }
    .sheet-content { padding-bottom: max(12px, env(safe-area-inset-bottom)); }
    .results { height: min(38dvh, 320px); scrollbar-gutter: stable; scroll-padding: 4px; }
    .tiles { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .tile { aspect-ratio: 1; min-height: 44px; }
    .tile[aria-pressed='true'] {
      background: rgb(var(--color-accent) / var(--color-accent-soft-alpha));
      border-color: rgb(var(--color-accent-ink));
    }
    .tile-name {
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      overflow: hidden;
      overflow-wrap: anywhere;
    }
    @media (max-width: 340px) {
      .sheet-content { padding-inline: 8px; }
      .tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
  `,
})
export class FoodPickerComponent {
  readonly foods = input.required<readonly Food[]>();
  // Parent-provided selection takes priority over the last tile picked here.
  readonly selection = input<Food | null>(null);
  /** Para sumar varios alimentos a algo (un plato): no recuerda el último ni ofrece cargar uno nuevo. */
  readonly adding = input(false);
  readonly chosen = output<Food>();
  readonly newFood = output<void>();

  private readonly id = ++nextPickerId;
  protected readonly labelId = `food-label-${this.id}`;
  protected readonly sheetId = `food-sheet-${this.id}`;
  protected readonly titleId = `food-title-${this.id}`;
  private readonly sheet = viewChild.required<ElementRef<HTMLDialogElement>>('sheet');
  private readonly opener = viewChild.required<unknown, ElementRef<HTMLButtonElement>>('opener', { read: ElementRef });
  private readonly closeButton = viewChild.required<ElementRef<HTMLButtonElement>>('closeButton');
  private readonly results = viewChild.required<ElementRef<HTMLElement>>('results');
  protected readonly search = new FormControl('', { nonNullable: true });
  private readonly searchValue = toSignal(this.search.valueChanges, { initialValue: '' });
  private readonly query = computed(() => foodNameKey(this.searchValue()));
  private readonly picked = signal<Food | null>(null);
  protected readonly shown = computed(() => this.selection() ?? this.picked());
  protected readonly servingOf = servingOf;
  protected readonly formatNutrients = formatFoodNutrients;
  protected readonly formatDecimal = formatDecimal;
  protected readonly filteredFoods = computed(() => {
    const query = this.query();
    return query ? this.foods().filter((food) => food.nameKey.includes(query)) : this.foods();
  });
  protected readonly resultCount = computed(() => {
    const count = this.filteredFoods().length;
    if (this.query()) return count === 1 ? '1 resultado' : `${count} resultados`;
    return count === 1 ? '1 cargado anteriormente' : `${count} cargados anteriormente`;
  });

  protected open(): void {
    this.search.reset();
    this.sheet().nativeElement.showModal();
    this.resetScroll();
    this.closeButton().nativeElement.focus();
  }

  protected resetScroll(): void {
    this.results().nativeElement.scrollTop = 0;
  }

  protected close(): void {
    this.sheet().nativeElement.close();
    this.opener().nativeElement.focus();
  }

  protected onBackdrop(event: MouseEvent): void {
    if (event.target === this.sheet().nativeElement) this.close();
  }

  protected choose(food: Food): void {
    if (!this.adding()) this.picked.set(food);
    this.close();
    this.chosen.emit(food);
  }

  protected startNewFood(): void {
    this.close();
    this.newFood.emit();
  }
}
