import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzCheckboxModule } from 'ng-zorro-antd/checkbox';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzModalModule } from 'ng-zorro-antd/modal';
import { NzRadioModule } from 'ng-zorro-antd/radio';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { Item, ItemCategory, ItemKind, ItemPatch, Unit } from '../../../api/generated/inventory';
import { ItemsApi } from '../../../api/inventory/items-api';
import { problemCode, problemMessage } from '../../../api/problem';
import { applyServerErrors, controlError } from '../../../shared/forms/server-errors';
import { DIMENSION_BASE_LABEL, KIND_LABELS, KINDS } from '../labels';

const QUANTITY = /^\d{1,12}(\.\d{1,3})?$/;
const GRAMS = /^\d{1,6}(\.\d{1,3})?$/;

const MESSAGES: Record<string, Record<string, string>> = {
  name: { required: 'Es obligatorio.', maxlength: 'Debe tener hasta 80 caracteres.' },
  kind: { required: 'Es obligatorio.' },
  categoryId: { required: 'Es obligatorio.' },
  stockUnit: { required: 'Es obligatorio.' },
  minimumStock: {
    required: 'Es obligatorio (puede ser 0).',
    pattern: 'Un número de 0 en adelante, con hasta 3 decimales.',
  },
  gramsPerUnit: {
    pattern: 'Un número mayor que cero, con hasta 3 decimales.',
    positive: 'Debe ser mayor que cero.',
  },
  portionSize: {
    pattern: 'Un número mayor que cero, con hasta 3 decimales.',
    positive: 'Debe ser mayor que cero.',
  },
};

/**
 * Dialog to create or change an item. The kind and the stock unit never change (the kardex is kept
 * in that unit), so they are only editable when creating.
 */
@Component({
  selector: 'erre-item-form',
  imports: [
    ReactiveFormsModule,
    NzModalModule,
    NzCheckboxModule,
    NzFormModule,
    NzInputModule,
    NzSelectModule,
    NzRadioModule,
    NzAlertModule,
  ],
  templateUrl: './item-form.html',
})
export class ItemForm {
  private readonly api = inject(ItemsApi);

  readonly item = input<Item | null>(null);
  readonly visible = input(false);
  /** Active categories and units to choose from. */
  readonly categories = input<ItemCategory[]>([]);
  readonly units = input<Unit[]>([]);
  readonly saved = output<Item>();
  readonly closed = output<void>();

  protected readonly editing = computed(() => this.item() !== null);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly kinds = KINDS;
  protected readonly kindLabels = KIND_LABELS;

  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(80)]],
    kind: ['PURCHASED' as ItemKind, Validators.required],
    categoryId: ['', Validators.required],
    stockUnit: ['', Validators.required],
    minimumStock: ['0', [Validators.required, Validators.pattern(QUANTITY)]],
    gramsPerUnit: [
      '',
      [
        Validators.pattern(GRAMS),
        (control: { value: string }) =>
          control.value && Number(control.value) <= 0 ? { positive: true } : null,
      ],
    ],
    tracksLots: [false],
    portionSize: [
      '',
      [
        Validators.pattern(QUANTITY),
        (control: { value: string }) =>
          control.value && Number(control.value) <= 0 ? { positive: true } : null,
      ],
    ],
  });

  private readonly kind = toSignal(this.form.controls.kind.valueChanges, {
    initialValue: 'PURCHASED' as ItemKind,
  });

  protected readonly portionLabel = computed(() =>
    this.stockUnitLabel() ? `Peso de porción (${this.stockUnitLabel()})` : 'Peso de porción',
  );

  /** Only a preparation is served in portions (pax). */
  protected readonly preparation = computed(
    () => (this.item()?.kind ?? this.kind()) === 'PREPARED',
  );

  private readonly stockUnitCode = toSignal(this.form.controls.stockUnit.valueChanges, {
    initialValue: '',
  });

  /** The unit chosen (or of the item being edited), to know its dimension. */
  protected readonly unit = computed(() => {
    const code = this.item()?.stockUnit ?? this.stockUnitCode();
    return this.units().find((unit) => unit.code === code);
  });

  /** Weight per unit only applies to what is counted in units (eggs, buns). */
  protected readonly counted = computed(
    () => (this.item()?.dimension ?? this.unit()?.dimension) === 'COUNT',
  );

  protected readonly stockUnitLabel = computed(() => {
    const dimension = this.item()?.dimension ?? this.unit()?.dimension;
    return dimension ? DIMENSION_BASE_LABEL[dimension] : '';
  });

  constructor() {
    effect(() => {
      if (!this.visible()) {
        return;
      }
      const item = this.item();
      this.error.set('');
      this.form.reset({
        name: item?.name ?? '',
        kind: item?.kind ?? 'PURCHASED',
        categoryId: item?.category.id ?? '',
        stockUnit: item?.stockUnit ?? '',
        minimumStock: item?.minimumStock ?? '0',
        gramsPerUnit: item?.gramsPerUnit ?? '',
        tracksLots: item?.tracksLots ?? false,
        portionSize: item?.portionSize ?? '',
      });
      // Once with lots, an item keeps them
      if (item?.tracksLots) {
        this.form.controls.tracksLots.disable();
      } else {
        this.form.controls.tracksLots.enable();
      }
      for (const field of ['kind', 'stockUnit'] as const) {
        if (item) {
          this.form.controls[field].disable();
        } else {
          this.form.controls[field].enable();
        }
      }
    });
  }

  protected message(field: string): string {
    const control = this.form.get(field);
    return control?.touched || control?.dirty
      ? controlError(this.form, field, MESSAGES[field])
      : '';
  }

  /** Category of the item even if it is inactive now, so the select can show it. */
  protected categoryOptions(): ItemCategory[] {
    const current = this.item()?.category;
    const options = this.categories();
    if (current && !options.some((category) => category.id === current.id)) {
      return [{ id: current.id, name: `${current.name} (inactiva)`, active: false }, ...options];
    }
    return options;
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const grams = this.counted() && value.gramsPerUnit ? value.gramsPerUnit : null;
    const portion = this.preparation() && value.portionSize ? value.portionSize : null;
    const item = this.item();
    const patch = item ? this.changes(item, value.name.trim(), value, grams, portion) : null;
    if (item && patch && Object.keys(patch).length === 0) {
      // Nothing changed: the API rejects an empty patch, so there is nothing to send
      this.closed.emit();
      return;
    }
    this.saving.set(true);
    this.error.set('');
    const request =
      item && patch
        ? this.api.update(item.id, patch)
        : this.api.create({
            name: value.name.trim(),
            kind: value.kind,
            categoryId: value.categoryId,
            stockUnit: value.stockUnit,
            minimumStock: value.minimumStock,
            ...(grams ? { gramsPerUnit: grams } : {}),
            ...(value.tracksLots ? { tracksLots: true } : {}),
            ...(portion ? { portionSize: portion } : {}),
          });
    request.subscribe({
      next: (result) => {
        this.saving.set(false);
        this.saved.emit(result);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        if (problemCode(error) === 'ITEM_ALREADY_EXISTS') {
          this.form.controls.name.setErrors({ server: problemMessage(error) });
        } else if (!applyServerErrors(this.form, error)) {
          this.error.set(problemMessage(error));
        }
      },
    });
  }

  /** Merge patch with only what changed; an emptied weight is sent as null to remove it. */
  private changes(
    item: Item,
    name: string,
    value: { categoryId: string; minimumStock: string; tracksLots: boolean },
    grams: string | null,
    portion: string | null,
  ): ItemPatch {
    const patch: ItemPatch = {};
    if (name !== item.name) {
      patch.name = name;
    }
    if (value.categoryId !== item.category.id) {
      patch.categoryId = value.categoryId;
    }
    if (Number(value.minimumStock) !== Number(item.minimumStock)) {
      patch.minimumStock = value.minimumStock;
    }
    if ((grams ?? null) !== (item.gramsPerUnit ?? null)) {
      patch.gramsPerUnit = grams;
    }
    if (value.tracksLots && !item.tracksLots) {
      patch.tracksLots = true;
    }
    if (
      (portion === null ? null : Number(portion)) !==
      (item.portionSize == null ? null : Number(item.portionSize))
    ) {
      patch.portionSize = portion;
    }
    return patch;
  }
}
