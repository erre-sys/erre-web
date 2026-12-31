import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzDividerModule } from 'ng-zorro-antd/divider';
import { NzDrawerModule } from 'ng-zorro-antd/drawer';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzSwitchModule } from 'ng-zorro-antd/switch';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { DishesApi } from '../../api/catalog/dishes-api';
import {
  Dish,
  DishUpdate,
  Extra,
  PriceHistory,
  RecipeCopyList,
  VatRate,
} from '../../api/generated/catalog';
import { problemMessage } from '../../api/problem';
import { applyServerErrors, controlMessage } from '../../shared/forms/server-errors';
import { MODE_LABELS } from '../recipes/labels';

/** Formats of the contract, checked here too so the user sees the error before sending. */
const MONEY = /^\d{1,4}(\.\d{1,2})?$/;

const positiveMoney = (control: { value: string }) =>
  control.value && Number(control.value) <= 0 ? { positive: true } : null;

const MESSAGES: Record<string, string> = {
  required: 'Es obligatorio.',
  maxlength: 'Es demasiado largo.',
  pattern: 'Un valor en dólares, con hasta dos decimales.',
  positive: 'Debe ser mayor que cero.',
  min: 'Es demasiado pequeño.',
  max: 'Es demasiado grande.',
};

/**
 * A dish: what it shows (name, text for the web, heating, allergens), its price with VAT and its
 * history, and its extras. To create one, its recipe and its first price come first; then the
 * drawer stays open to add the extras.
 */
@Component({
  selector: 'erre-dish-drawer',
  imports: [
    FormsModule,
    ReactiveFormsModule,
    NzDrawerModule,
    NzFormModule,
    NzInputModule,
    NzSelectModule,
    NzButtonModule,
    NzAlertModule,
    NzSwitchModule,
    NzTagModule,
    NzIconModule,
    NzDividerModule,
  ],
  templateUrl: './dish-drawer.html',
  styleUrl: './dish-drawer.scss',
})
export class DishDrawer {
  private readonly api = inject(DishesApi);
  private readonly fb = inject(FormBuilder).nonNullable;

  /** The dish to show, 'new' to create one, or null when closed. */
  readonly dishId = input<string | null>(null);
  readonly canEdit = input(false);
  readonly changed = output<void>();
  readonly closed = output<void>();

  protected readonly dish = signal<Dish | null>(null);
  protected readonly creating = signal(false);
  protected readonly recipes = signal<RecipeCopyList>([]);
  protected readonly prices = signal<PriceHistory>([]);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly modes = MODE_LABELS;
  protected readonly vatRates: VatRate[] = [15, 0];

  protected readonly visible = computed(() => this.dishId() !== null);
  protected readonly title = computed(() =>
    this.creating() ? 'Nuevo plato' : (this.dish()?.name ?? 'Plato'),
  );
  /** The recipe chosen when creating, to show its cost and minimum price next to the price. */
  protected readonly chosenRecipe = signal<RecipeCopyList[number] | null>(null);

  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(80)]],
    description: ['', Validators.maxLength(500)],
    recipeId: ['', Validators.required],
    price: ['', [Validators.required, Validators.pattern(MONEY), positiveMoney]],
    vatRate: [15 as VatRate, Validators.required],
    portionGrams: [null as number | null, [Validators.min(1), Validators.max(5000)]],
    heatingMinutes: [null as number | null, [Validators.min(0), Validators.max(120)]],
    microwave: ['', Validators.maxLength(300)],
    stove: ['', Validators.maxLength(300)],
    storage: ['', Validators.maxLength(300)],
    allergens: [[] as string[]],
    featured: [false],
    published: [false],
    active: [true],
    soldOut: [false],
  });

  protected readonly priceForm = this.fb.group({
    price: ['', [Validators.required, Validators.pattern(MONEY), positiveMoney]],
    vatRate: [15 as VatRate, Validators.required],
  });

  protected readonly extraForm = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(60)]],
    price: ['', [Validators.required, Validators.pattern(MONEY), positiveMoney]],
    recipeId: [null as string | null],
  });

  constructor() {
    effect(() => {
      const id = this.dishId();
      this.error.set('');
      this.dish.set(null);
      this.prices.set([]);
      if (id === null) {
        return;
      }
      this.creating.set(id === 'new');
      this.api.recipes().subscribe({
        next: (recipes) => this.recipes.set(recipes),
        error: (error) => this.error.set(problemMessage(error)),
      });
      if (id === 'new') {
        this.chosenRecipe.set(null);
        this.form.reset();
        this.form.controls.recipeId.enable();
        this.form.controls.price.enable();
        this.form.controls.vatRate.enable();
      } else {
        this.load(id);
      }
    });
    this.form.controls.recipeId.valueChanges.subscribe((recipeId) =>
      this.chosenRecipe.set(this.recipes().find((recipe) => recipe.id === recipeId) ?? null),
    );
  }

  protected message(field: string): string {
    return controlMessage(this.form.get(field), MESSAGES);
  }

  protected priceMessage(field: string): string {
    return controlMessage(this.priceForm.get(field), MESSAGES);
  }

  protected extraMessage(field: string): string {
    return controlMessage(this.extraForm.get(field), MESSAGES);
  }

  /** Creates the dish, or saves what it shows. */
  protected save(): void {
    if (this.creating()) {
      for (const field of ['recipeId', 'price', 'vatRate'] as const) {
        this.form.controls[field].enable();
      }
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const details: DishUpdate = {
      name: value.name.trim(),
      description: text(value.description),
      portionGrams: value.portionGrams || null,
      heatingMinutes: value.heatingMinutes ?? null,
      heating: { microwave: text(value.microwave), stove: text(value.stove) },
      storage: text(value.storage),
      allergens: value.allergens.map((allergen) => allergen.trim()).filter(Boolean),
      featured: value.featured,
      published: value.published,
      active: value.active,
      soldOut: value.soldOut,
    };
    const dish = this.dish();
    const request = dish
      ? this.api.update(dish.id, details)
      : this.api.create({
          ...details,
          recipeId: value.recipeId,
          price: value.price,
          vatRate: value.vatRate,
        });
    this.saving.set(true);
    this.error.set('');
    request.subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.creating.set(false);
        this.show(saved);
        this.changed.emit();
      },
      error: (error) => {
        this.saving.set(false);
        if (
          !applyServerErrors(this.form, error, {
            'heating.microwave': 'microwave',
            'heating.stove': 'stove',
          })
        ) {
          this.error.set(problemMessage(error));
        }
      },
    });
  }

  protected changePrice(): void {
    const dish = this.dish();
    if (!dish || this.priceForm.invalid) {
      this.priceForm.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.api.changePrice(dish.id, this.priceForm.getRawValue()).subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.show(saved);
        this.changed.emit();
      },
      error: (error) => {
        this.saving.set(false);
        if (!applyServerErrors(this.priceForm, error)) {
          this.error.set(problemMessage(error));
        }
      },
    });
  }

  protected addExtra(): void {
    const dish = this.dish();
    if (!dish || this.extraForm.invalid) {
      this.extraForm.markAllAsTouched();
      return;
    }
    const value = this.extraForm.getRawValue();
    this.saving.set(true);
    this.api
      .addExtra(dish.id, {
        name: value.name.trim(),
        price: value.price,
        recipeId: value.recipeId,
        active: true,
      })
      .subscribe({
        next: (saved) => {
          this.saving.set(false);
          this.extraForm.reset();
          this.show(saved);
        },
        error: (error) => {
          this.saving.set(false);
          if (!applyServerErrors(this.extraForm, error)) {
            this.error.set(problemMessage(error));
          }
        },
      });
  }

  /** Turns an extra on or off; an extra is never deleted. */
  protected toggleExtra(extra: Extra): void {
    const dish = this.dish();
    if (!dish) {
      return;
    }
    this.api
      .updateExtra(dish.id, extra.id, {
        name: extra.name,
        price: extra.price,
        recipeId: extra.recipeId,
        active: !extra.active,
      })
      .subscribe({
        next: (saved) => this.show(saved),
        error: (error) => this.error.set(problemMessage(error)),
      });
  }

  private load(id: string): void {
    this.api.get(id).subscribe({
      next: (dish) => this.show(dish),
      error: (error) => this.error.set(problemMessage(error)),
    });
  }

  private show(dish: Dish): void {
    this.dish.set(dish);
    this.form.reset({
      name: dish.name,
      description: dish.description ?? '',
      recipeId: dish.recipe.id,
      price: dish.price.price,
      vatRate: dish.price.vatRate,
      portionGrams: dish.portionGramsOverride ?? null,
      heatingMinutes: dish.heatingMinutes,
      microwave: dish.heating.microwave ?? '',
      stove: dish.heating.stove ?? '',
      storage: dish.storage ?? '',
      allergens: dish.allergens,
      featured: dish.featured,
      published: dish.published,
      active: dish.active,
      soldOut: dish.soldOut,
    });
    for (const field of ['recipeId', 'price', 'vatRate'] as const) {
      this.form.controls[field].disable();
    }
    if (!this.canEdit()) {
      this.form.disable();
    }
    this.priceForm.reset({ price: dish.price.price, vatRate: dish.price.vatRate });
    this.api.prices(dish.id).subscribe({ next: (prices) => this.prices.set(prices) });
  }
}

/** Trimmed, or null when there is nothing. */
function text(value: string): string | null {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}
