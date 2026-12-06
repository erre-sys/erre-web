import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzModalModule } from 'ng-zorro-antd/modal';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzTooltipModule } from 'ng-zorro-antd/tooltip';
import { Item, Production, Unit } from '../../../api/generated/inventory';
import { ItemsApi } from '../../../api/inventory/items-api';
import { StockApi } from '../../../api/inventory/stock-api';
import { UnitsApi } from '../../../api/inventory/units-api';
import { problemMessage } from '../../../api/problem';
import { applyServerErrors } from '../../../shared/forms/server-errors';

const QUANTITY = /^\d{1,12}(\.\d{1,3})?$/;

function positive(control: AbstractControl): { positive: true } | null {
  return control.value !== '' && Number(control.value) <= 0 ? { positive: true } : null;
}

/** Dialog to register a batch: the PREPARED item and what it used, each in any unit of its kind. */
@Component({
  selector: 'erre-production-form',
  imports: [
    ReactiveFormsModule,
    NzAlertModule,
    NzButtonModule,
    NzFormModule,
    NzIconModule,
    NzInputModule,
    NzModalModule,
    NzSelectModule,
    NzTooltipModule,
  ],
  styles: `
    .pax {
      margin: -0.5rem 0 1rem;
      font-weight: 500;
    }
  `,
  templateUrl: './production-form.html',
})
export class ProductionForm {
  private readonly api = inject(StockApi);
  private readonly fb = inject(FormBuilder).nonNullable;

  readonly visible = input(false);
  readonly produced = output<Production>();
  readonly closed = output<void>();

  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly items = signal<Item[]>([]);
  protected readonly units = signal<Unit[]>([]);
  protected readonly prepared = computed(() =>
    this.items().filter((item) => item.kind === 'PREPARED'),
  );

  protected readonly form = this.fb.group({
    itemId: ['', Validators.required],
    quantity: ['', [Validators.required, Validators.pattern(QUANTITY), positive]],
    unit: ['', Validators.required],
    note: ['', Validators.maxLength(200)],
    expiryDate: [
      '',
      (control: AbstractControl<string>) =>
        !control.value && this.lotItem(control.parent?.get('itemId')?.value as string)
          ? { required: true }
          : null,
    ],
    lotCode: ['', Validators.maxLength(40)],
    consumptions: this.fb.array([this.used()]),
  });

  private readonly producedId = toSignal(this.form.controls.itemId.valueChanges, {
    initialValue: '',
  });

  /** The item produced keeps its stock in lots: the batch needs its expiry date. */
  protected readonly producedWithLots = computed(() => this.lotItem(this.producedId() ?? ''));

  private readonly formValue = toSignal(this.form.valueChanges, { initialValue: {} });

  /**
   * Whole portions (pax) of what is being registered, with what is left; null when the
   * preparation has no portion weight or the quantity is not valid yet.
   */
  protected readonly portions = computed(() => {
    const value = this.formValue() as { itemId?: string; quantity?: string; unit?: string };
    const item = this.items().find((candidate) => candidate.id === value.itemId);
    const unit = this.units().find((candidate) => candidate.code === value.unit);
    const stockUnit = this.units().find((candidate) => candidate.code === item?.stockUnit);
    if (!item?.portionSize || !unit || !stockUnit || !QUANTITY.test(value.quantity ?? '')) {
      return null;
    }
    return portionsOf(
      Number(value.quantity) * (Number(unit.baseFactor) / Number(stockUnit.baseFactor)),
      Number(item.portionSize),
      item.stockUnit,
    );
  });

  /** "= 13 pax (sobran 100 g)" under the total produced. */
  protected readonly paxText = computed(() => {
    const portions = this.portions();
    if (!portions) {
      return '';
    }
    const leftover = portions.leftover.startsWith('0 ') ? '' : ` (sobran ${portions.leftover})`;
    return `= ${portions.pax} pax${leftover}`;
  });

  private lotItem(itemId: string): boolean {
    return this.items().find((item) => item.id === itemId)?.tracksLots ?? false;
  }

  constructor() {
    inject(ItemsApi)
      .list({ active: true, size: 100, sort: 'name,asc' })
      .subscribe({ next: (page) => this.items.set(page.content) });
    inject(UnitsApi)
      .list({ active: true, size: 100, sort: 'code,asc' })
      .subscribe({ next: (page) => this.units.set(page.content) });
    effect(() => {
      if (this.visible()) {
        this.error.set('');
        this.form.reset();
        this.lines.clear();
        this.lines.push(this.used());
      }
    });
  }

  protected get lines(): FormArray<FormGroup> {
    return this.form.controls.consumptions as unknown as FormArray<FormGroup>;
  }

  /** What a batch can use: any active item but the one produced. */
  protected consumable(): Item[] {
    return this.items().filter((item) => item.id !== this.producedId());
  }

  protected unitsOf(itemId: string): Unit[] {
    const item = this.items().find((candidate) => candidate.id === itemId);
    return item ? this.units().filter((unit) => unit.dimension === item.dimension) : [];
  }

  /** The unit starts as the stock unit of the item chosen. */
  protected onItem(control: AbstractControl, itemId: string): void {
    const item = this.items().find((candidate) => candidate.id === itemId);
    control.get('unit')?.setValue(item?.stockUnit ?? '');
    control.get('expiryDate')?.updateValueAndValidity();
  }

  protected addLine(): void {
    this.lines.push(this.used());
  }

  protected removeLine(index: number): void {
    if (this.lines.length > 1) {
      this.lines.removeAt(index);
    }
  }

  protected invalid(control: AbstractControl | null): boolean {
    return !!control && control.invalid && (control.touched || control.dirty);
  }

  protected serverError(control: AbstractControl | null): string {
    const message = control?.errors?.['server'];
    return typeof message === 'string' ? message : '';
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    this.saving.set(true);
    this.error.set('');
    this.api
      .produce({
        itemId: value.itemId,
        quantity: value.quantity,
        unit: value.unit,
        ...(value.note.trim() ? { note: value.note.trim() } : {}),
        ...(this.producedWithLots() ? { expiryDate: value.expiryDate } : {}),
        ...(this.producedWithLots() && value.lotCode.trim()
          ? { lotCode: value.lotCode.trim() }
          : {}),
        consumptions: this.lines.getRawValue().map((line) => ({
          itemId: line['itemId'],
          quantity: line['quantity'],
          unit: line['unit'],
        })),
      })
      .subscribe({
        next: (production) => {
          this.saving.set(false);
          this.produced.emit(production);
        },
        error: (error: unknown) => {
          this.saving.set(false);
          if (!applyServerErrors(this.form, error)) {
            this.error.set(problemMessage(error));
          }
        },
      });
  }

  private used(): FormGroup {
    return this.fb.group({
      itemId: ['', Validators.required],
      quantity: ['', [Validators.required, Validators.pattern(QUANTITY), positive]],
      unit: ['', Validators.required],
    });
  }
}

/**
 * Whole portions in a quantity, and what is left, both in the stock unit. Counted in thousandths,
 * like the API (3 decimals), so 4 kg in portions of 0.3 kg are 13 and 0.1 left, not 0.0999…
 */
export function portionsOf(
  quantity: number,
  portion: number,
  unit: string,
): { pax: number; leftover: string } {
  const amount = Math.round(quantity * 1000);
  const size = Math.round(portion * 1000);
  const pax = Math.floor(amount / size);
  return { pax, leftover: `${(amount - pax * size) / 1000} ${unit}` };
}
