import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzCheckboxModule } from 'ng-zorro-antd/checkbox';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzModalModule } from 'ng-zorro-antd/modal';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzTableModule } from 'ng-zorro-antd/table';
import { distinctUntilChanged, map } from 'rxjs';
import {
  PaymentMethod,
  PurchaseSummary,
  Supplier,
  SupplierPayment,
} from '../../../api/generated/inventory';
import { PaymentsApi } from '../../../api/inventory/payments-api';
import { PurchasesApi } from '../../../api/inventory/purchases-api';
import { problemMessage } from '../../../api/problem';
import { applyServerErrors, controlError } from '../../../shared/forms/server-errors';
import { day } from '../purchases/purchases-page';
import { PAYMENT_METHOD_LABELS, PAYMENT_METHODS } from '../labels';

const AMOUNT = /^\d{1,10}(\.\d{1,2})?$/;

const MESSAGES: Record<string, Record<string, string>> = {
  supplierId: { required: 'Elige el proveedor.' },
  date: { required: 'Es obligatoria.', future: 'No puede ser una fecha futura.' },
  method: { required: 'Elige la forma de pago.' },
  reference: { maxlength: 'Debe tener hasta 60 caracteres.' },
  notes: { maxlength: 'Debe tener hasta 500 caracteres.' },
};

const AMOUNT_MESSAGES: Record<string, string> = {
  required: 'Escribe el monto.',
  pattern: 'Un valor con hasta 2 decimales.',
  positive: 'Debe ser mayor que 0.',
  exceeds: 'Es más de lo que se debe.',
};

/** In cents, to add and compare amounts without the errors of floating point. */
export function cents(value: string): number {
  const [whole, fraction = ''] = value.split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0').slice(0, 2));
}

/** Cents as the API writes money: 1234 → "12.34". */
export function money(value: number): string {
  return `${Math.floor(value / 100)}.${String(value % 100).padStart(2, '0')}`;
}

/** Today in the browser, as the API writes dates. */
export function today(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const date = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${date}`;
}

/**
 * Dialog to register a payment to a supplier: it lists the confirmed purchases still owed, and
 * each one checked is paid the amount written (all its balance by default). A record only: no
 * money moves through erre.
 */
@Component({
  selector: 'erre-payment-form',
  imports: [
    ReactiveFormsModule,
    NzAlertModule,
    NzCheckboxModule,
    NzFormModule,
    NzInputModule,
    NzModalModule,
    NzSelectModule,
    NzTableModule,
  ],
  styles: `
    .amount {
      max-width: 9rem;
      text-align: right;
    }
    .total {
      text-align: right;
      margin: 0.75rem 0 0;
    }
  `,
  templateUrl: './payment-form.html',
})
export class PaymentForm {
  private readonly api = inject(PaymentsApi);
  private readonly purchasesApi = inject(PurchasesApi);
  private readonly messages = inject(NzMessageService);
  private readonly fb = inject(FormBuilder).nonNullable;

  readonly visible = input(false);
  readonly suppliers = input<Supplier[]>([]);
  /** The supplier to start with, when the dialog opens. */
  readonly supplierId = input<string | null>(null);
  readonly saved = output<SupplierPayment>();
  readonly closed = output<void>();

  protected readonly methods = PAYMENT_METHODS;
  protected readonly methodLabel = (method: PaymentMethod) => PAYMENT_METHOD_LABELS[method];
  protected readonly day = day;
  protected readonly saving = signal(false);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  /** The purchases still owed of the chosen supplier, by due date. */
  protected readonly owed = signal<PurchaseSummary[]>([]);

  protected readonly form = this.fb.group({
    supplierId: ['', Validators.required],
    date: [today(), [Validators.required, notFuture]],
    method: ['TRANSFER' as PaymentMethod, Validators.required],
    reference: ['', Validators.maxLength(60)],
    notes: ['', Validators.maxLength(500)],
    rows: this.fb.array<ReturnType<PaymentForm['row']>>([]),
  });

  /** Raw values: the amount of an unchecked purchase is disabled, and not in `value`. */
  private readonly rowsValue = toSignal(
    this.form.controls.rows.valueChanges.pipe(map(() => this.form.controls.rows.getRawValue())),
    { initialValue: [] },
  );

  /** What will be paid: the sum of the amounts checked. */
  protected readonly total = computed(() =>
    money(
      this.rowsValue()
        .filter((row) => row.pay && AMOUNT.test(row.amount ?? ''))
        .reduce((sum, row) => sum + cents(row.amount ?? '0'), 0),
    ),
  );
  protected readonly nothingChecked = signal(false);

  constructor() {
    effect(() => {
      if (!this.visible()) {
        return;
      }
      this.error.set('');
      this.nothingChecked.set(false);
      this.form.reset({ supplierId: '', date: today(), method: 'TRANSFER' });
      this.form.controls.rows.clear();
      this.owed.set([]);
      const supplier = this.supplierId();
      if (supplier) {
        this.form.controls.supplierId.setValue(supplier);
      }
    });
    this.form.controls.supplierId.valueChanges
      .pipe(distinctUntilChanged(), takeUntilDestroyed())
      .subscribe((supplier) => this.load(supplier));
  }

  protected rows() {
    return this.form.controls.rows.controls;
  }

  /** The purchases still owed of the supplier, oldest due first; a checked one pays its balance. */
  private load(supplierId: string): void {
    this.form.controls.rows.clear();
    this.owed.set([]);
    if (!supplierId) {
      return;
    }
    this.loading.set(true);
    this.purchasesApi.list({ supplier: supplierId, payable: true, size: 100 }).subscribe({
      next: (page) => {
        const owed = [...page.content].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
        owed.forEach((purchase) => this.form.controls.rows.push(this.row(purchase)));
        this.owed.set(owed);
        this.loading.set(false);
      },
      error: (failure: unknown) => {
        this.loading.set(false);
        this.error.set(problemMessage(failure));
      },
    });
  }

  private row(purchase: PurchaseSummary) {
    const group = this.fb.group({
      pay: [false],
      amount: [{ value: purchase.balance, disabled: true }],
    });
    group.controls.amount.addValidators((control) => amountErrors(control, purchase.balance));
    group.controls.pay.valueChanges.subscribe((pay) =>
      pay ? group.controls.amount.enable() : group.controls.amount.disable(),
    );
    return group;
  }

  protected message(field: string): string {
    const control = this.form.get(field);
    return control?.touched || control?.dirty
      ? controlError(this.form, field, MESSAGES[field])
      : '';
  }

  protected amountMessage(index: number): string {
    const path = `rows.${index}.amount`;
    const control = this.form.get(path);
    return control?.touched || control?.dirty ? controlError(this.form, path, AMOUNT_MESSAGES) : '';
  }

  protected submit(): void {
    const value = this.form.getRawValue();
    const checked = value.rows.map((row, index) => ({ ...row, index })).filter((row) => row.pay);
    this.nothingChecked.set(checked.length === 0);
    if (this.form.invalid || checked.length === 0) {
      this.form.markAllAsTouched();
      return;
    }
    const owed = this.owed();
    const aliases: Record<string, string> = {};
    checked.forEach((row, position) => {
      aliases[`allocations[${position}].amount`] = `rows.${row.index}.amount`;
      aliases[`allocations[${position}].purchaseId`] = `rows.${row.index}.amount`;
    });
    const reference = value.reference.trim();
    const notes = value.notes.trim();
    this.saving.set(true);
    this.error.set('');
    this.api
      .register({
        supplierId: value.supplierId,
        date: value.date,
        method: value.method,
        ...(reference ? { reference } : {}),
        ...(notes ? { notes } : {}),
        allocations: checked.map((row) => ({
          purchaseId: owed[row.index].id,
          amount: row.amount,
        })),
      })
      .subscribe({
        next: (payment) => {
          this.saving.set(false);
          this.messages.success(`Pago ${payment.number} registrado por $ ${payment.amount}.`);
          this.saved.emit(payment);
        },
        error: (failure: unknown) => {
          this.saving.set(false);
          if (!applyServerErrors(this.form, failure, aliases)) {
            this.error.set(problemMessage(failure));
          }
        },
      });
  }
}

/** A date of the form (yyyy-MM-dd) after today. */
function notFuture(control: AbstractControl<string>): ValidationErrors | null {
  return control.value && control.value > today() ? { future: true } : null;
}

/** An amount in cents, above 0 and up to the balance. */
function amountErrors(control: AbstractControl, balance: string): ValidationErrors | null {
  const value = String(control.value ?? '').trim();
  if (!value) {
    return { required: true };
  }
  if (!AMOUNT.test(value)) {
    return { pattern: true };
  }
  if (cents(value) === 0) {
    return { positive: true };
  }
  return cents(value) > cents(balance) ? { exceeds: true } : null;
}
