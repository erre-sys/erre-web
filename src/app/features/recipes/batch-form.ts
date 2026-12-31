import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzModalModule } from 'ng-zorro-antd/modal';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { Batch, BatchCreate, Ingredient, Recipe, Unit } from '../../api/generated/recipes';
import { problemCode, problemMessage } from '../../api/problem';
import { BatchesApi } from '../../api/recipes/batches-api';
import { RecipeLookupsApi } from '../../api/recipes/recipe-lookups-api';
import { RecipesApi } from '../../api/recipes/recipes-api';
import { applyServerErrors, controlMessage } from '../../shared/forms/server-errors';
import { dimensionOfBase } from './labels';
import { PartPicker } from './part-picker';
import { portionsOf } from '../../shared/kitchen/portions';
import { AMOUNT, Part } from './recipe-form';

/** Limits of the API for a batch: inventory takes them like this. */
export const LOT_CODE_MAX = 40;
export const BATCH_NOTE_MAX = 200;

const MESSAGES: Record<string, string> = {
  required: 'Es obligatorio.',
  pattern: 'Un número con hasta 6 decimales.',
  positive: 'Debe ser mayor que cero.',
  maxlength: 'Es demasiado largo.',
};

/** Fields of the API whose control has another name. */
const ALIASES: Record<string, string> = {
  'quantity.quantity': 'quantity',
  'quantity.unit': 'unit',
  recipeId: 'recipe',
};

function positive(control: AbstractControl<string>): { positive: true } | null {
  return control.value && AMOUNT.test(control.value) && Number(control.value) <= 0
    ? { positive: true }
    : null;
}

/** The date as the API takes it, in the local day: 2027-01-02. */
export function isoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/**
 * Dialog to register a batch of a BATCH recipe: how much it makes and, if its preparation keeps
 * lots, the expiry. What it takes from inventory is worked out by the API from the current version.
 */
@Component({
  selector: 'erre-batch-form',
  imports: [
    ReactiveFormsModule,
    PartPicker,
    NzAlertModule,
    NzButtonModule,
    NzFormModule,
    NzInputModule,
    NzModalModule,
    NzSelectModule,
  ],
  templateUrl: './batch-form.html',
  styles: `
    .portions {
      margin: -0.5rem 0 1rem;
      font-weight: 500;
    }
    .amount {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 6rem;
      gap: 8px;
    }
  `,
})
export class BatchForm {
  private readonly batches = inject(BatchesApi);
  private readonly recipes = inject(RecipesApi);
  private readonly lookups = inject(RecipeLookupsApi);
  private readonly fb = inject(FormBuilder).nonNullable;

  readonly visible = input(false);
  /** A recipe to start with, as when coming from its editor. */
  readonly recipeId = input<string | null>(null);
  readonly registered = output<Batch>();
  readonly closed = output<void>();

  protected readonly form = this.fb.group({
    recipe: this.fb.control<Part | null>(null, Validators.required),
    quantity: ['', [Validators.required, Validators.pattern(AMOUNT), positive]],
    unit: ['', Validators.required],
    expiryDate: [''],
    lotCode: ['', Validators.maxLength(LOT_CODE_MAX)],
    note: ['', Validators.maxLength(BATCH_NOTE_MAX)],
  });

  protected readonly recipe = signal<Recipe | null>(null);
  protected readonly produced = signal<Ingredient | null>(null);
  protected readonly units = signal<Unit[]>([]);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly lotCodeMax = LOT_CODE_MAX;
  protected readonly noteMax = BATCH_NOTE_MAX;

  /** Units of what the recipe yields. */
  protected readonly yieldUnits = computed(() => {
    const dimension = dimensionOfBase(this.recipe()?.version.yield.unit ?? '');
    return this.units().filter((unit) => unit.dimension === dimension);
  });

  private readonly value = toSignal(this.form.valueChanges, { initialValue: this.form.value });

  /** "= 16 porciones de 150 g, sobran 100 g": what the batch makes in portions of the recipe. */
  protected readonly portions = computed(() => {
    const recipe = this.recipe();
    const { quantity, unit } = this.value();
    const factor = this.units().find((item) => item.code === unit)?.baseFactor;
    if (!recipe || !quantity || !AMOUNT.test(quantity) || !factor) {
      return '';
    }
    const portion = recipe.version.portionSize;
    const { pax, leftover } = portionsOf(
      Number(quantity) * Number(factor),
      Number(portion.quantity),
      portion.unit,
    );
    return `= ${pax} porciones de ${portion.quantity} ${portion.unit}, sobran ${leftover}`;
  });

  constructor() {
    this.lookups.units().subscribe((units) => this.units.set(units.filter((unit) => unit.active)));
    effect(() => {
      if (this.visible()) {
        this.start(this.recipeId());
      }
    });
  }

  /** A recipe picked in the dialog. */
  protected choose(part: Part): void {
    this.form.controls.recipe.setValue(part);
    this.recipes.get(part.id).subscribe({
      next: (recipe) => this.use(recipe),
      error: (error: unknown) => this.error.set(problemMessage(error)),
    });
  }

  /** The recipe and its preparation: what it yields, its portion and whether it keeps lots. */
  private use(recipe: Recipe): void {
    const dimension = dimensionOfBase(recipe.version.yield.unit);
    if (recipe.mode !== 'BATCH' || !recipe.producedItemId || !dimension) {
      return;
    }
    this.lookups.ingredient(recipe.producedItemId).subscribe({
      next: (produced) => {
        this.recipe.set(recipe);
        this.produced.set(produced);
        this.form.controls.recipe.setValue({ id: recipe.id, name: recipe.name, dimension });
        this.form.controls.unit.setValue(recipe.version.yield.unit);
        this.form.controls.expiryDate.setValidators(
          produced.tracksLots ? Validators.required : null,
        );
        this.form.controls.expiryDate.updateValueAndValidity();
      },
      error: (error: unknown) => this.error.set(problemMessage(error)),
    });
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const lots = this.produced()?.tracksLots ?? false;
    const body: BatchCreate = {
      recipeId: value.recipe?.id as string,
      quantity: { quantity: value.quantity, unit: value.unit },
      ...(lots && value.expiryDate ? { expiryDate: value.expiryDate } : {}),
      ...(lots && value.lotCode.trim() ? { lotCode: value.lotCode.trim() } : {}),
      ...(value.note.trim() ? { note: value.note.trim() } : {}),
    };
    this.saving.set(true);
    this.error.set('');
    this.batches.register(body).subscribe({
      next: (batch) => {
        this.saving.set(false);
        this.registered.emit(batch);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        if (
          problemCode(error) === 'VALIDATION_FAILED' &&
          applyServerErrors(this.form, error, ALIASES)
        ) {
          return;
        }
        this.error.set(problemMessage(error));
      },
    });
  }

  protected message(control: AbstractControl | null): string {
    return controlMessage(control, MESSAGES);
  }

  /** Expiry dates before today make no sense for what was just cooked. */
  protected readonly today = isoDate(new Date());

  private start(recipeId: string | null): void {
    this.form.reset();
    this.recipe.set(null);
    this.produced.set(null);
    this.error.set('');
    if (recipeId) {
      this.recipes.get(recipeId).subscribe({
        next: (recipe) => this.use(recipe),
        error: (error: unknown) => this.error.set(problemMessage(error)),
      });
    }
  }
}
