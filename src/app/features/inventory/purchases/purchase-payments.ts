import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzModalModule } from 'ng-zorro-antd/modal';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzTableModule } from 'ng-zorro-antd/table';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzTooltipModule } from 'ng-zorro-antd/tooltip';
import { PaymentMethod, Purchase, SupplierPayment } from '../../../api/generated/inventory';
import { PaymentsApi } from '../../../api/inventory/payments-api';
import { problemMessage } from '../../../api/problem';
import { AuthService } from '../../../core/auth/auth.service';
import { applyServerErrors, controlError } from '../../../shared/forms/server-errors';
import { cents, today } from '../../../shared/money/money';
import { PAYMENT_METHOD_LABELS, PAYMENT_METHODS, PAYMENT_STATUS } from '../labels';
import { day } from './purchases-page';

const AMOUNT = /^\d{1,10}(\.\d{1,2})?$/;

const MESSAGES: Record<string, Record<string, string>> = {
  date: { required: 'Es obligatoria.', future: 'No puede ser una fecha futura.' },
  method: { required: 'Elige la forma de pago.' },
  reference: { maxlength: 'Debe tener hasta 60 caracteres.' },
  notes: { maxlength: 'Debe tener hasta 500 caracteres.' },
  amount: {
    required: 'Escribe el monto.',
    pattern: 'Un valor con hasta 2 decimales.',
    positive: 'Debe ser mayor que 0.',
    exceeds: 'Es más de lo que se debe.',
  },
};

/**
 * The payments of one purchase (one invoice), as in the old system: its history, paying part or
 * all of what is owed, and voiding a payment. A record only: no money moves through erre. The
 * API can also pay several invoices in one payment; this screen pays one at a time.
 */
@Component({
  selector: 'erre-purchase-payments',
  imports: [
    ReactiveFormsModule,
    NzAlertModule,
    NzButtonModule,
    NzFormModule,
    NzIconModule,
    NzInputModule,
    NzModalModule,
    NzSelectModule,
    NzTableModule,
    NzTagModule,
    NzTooltipModule,
  ],
  styles: `
    .panel {
      margin-top: 1rem;
      padding: 1.25rem;
      background: #fff;
      border-radius: 8px;
    }
    .section-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 1rem;
      margin-bottom: 0.75rem;
    }
    h2 {
      font-size: 1.1rem;
      margin: 0;
    }
  `,
  templateUrl: './purchase-payments.html',
})
export class PurchasePayments {
  private readonly api = inject(PaymentsApi);
  private readonly auth = inject(AuthService);
  private readonly messages = inject(NzMessageService);
  private readonly fb = inject(FormBuilder).nonNullable;

  readonly purchase = input.required<Purchase>();
  /** A payment was registered or voided: what is owed changed. */
  readonly changed = output<void>();

  protected readonly canPay = computed(() => this.auth.hasRole('ADMIN'));
  protected readonly owes = computed(
    () => this.purchase().status === 'CONFIRMED' && this.purchase().paymentStatus !== 'PAID',
  );
  protected readonly payments = signal<SupplierPayment[]>([]);
  protected readonly loadError = signal('');
  protected readonly methods = PAYMENT_METHODS;
  protected readonly methodLabel = (method: PaymentMethod) => PAYMENT_METHOD_LABELS[method];
  protected readonly status = (payment: SupplierPayment) => PAYMENT_STATUS[payment.status];
  protected readonly day = day;

  protected readonly payVisible = signal(false);
  protected readonly voiding = signal<SupplierPayment | null>(null);
  protected readonly saving = signal(false);
  protected readonly error = signal('');

  protected readonly form = this.fb.group({
    date: [today(), [Validators.required, notFuture]],
    method: ['TRANSFER' as PaymentMethod, Validators.required],
    reference: ['', Validators.maxLength(60)],
    amount: ['', (control: AbstractControl<string>) => amountErrors(control, this.owedNow)],
    notes: ['', Validators.maxLength(500)],
  });
  protected readonly voidReason = this.fb.control('', [
    Validators.required,
    Validators.maxLength(200),
  ]);

  constructor() {
    effect(() => this.load(this.purchase().id));
  }

  /** What was owed when the dialog opened; the form is built before the input arrives. */
  private owedNow = '0.00';

  protected openPay(): void {
    this.error.set('');
    this.owedNow = this.purchase().balance;
    this.form.reset({ date: today(), method: 'TRANSFER', amount: this.owedNow });
    this.payVisible.set(true);
  }

  protected message(field: string): string {
    const control = this.form.get(field);
    return control?.touched || control?.dirty
      ? controlError(this.form, field, MESSAGES[field])
      : '';
  }

  protected pay(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const reference = value.reference.trim();
    const notes = value.notes.trim();
    this.saving.set(true);
    this.error.set('');
    this.api
      .register({
        supplierId: this.purchase().supplier.id,
        date: value.date,
        method: value.method,
        ...(reference ? { reference } : {}),
        ...(notes ? { notes } : {}),
        allocations: [{ purchaseId: this.purchase().id, amount: value.amount.trim() }],
      })
      .subscribe({
        next: (payment) => {
          this.saving.set(false);
          this.payVisible.set(false);
          this.messages.success(`Pago ${payment.number} registrado por $ ${payment.amount}.`);
          this.changed.emit();
        },
        error: (failure: unknown) => {
          this.saving.set(false);
          const aliases = {
            'allocations[0].amount': 'amount',
            'allocations[0].purchaseId': 'amount',
          };
          if (!applyServerErrors(this.form, failure, aliases)) {
            this.error.set(problemMessage(failure));
          }
        },
      });
  }

  protected askVoid(payment: SupplierPayment): void {
    this.voidReason.reset('');
    this.voiding.set(payment);
  }

  protected voidIt(): void {
    const payment = this.voiding();
    if (!payment || this.voidReason.invalid) {
      this.voidReason.markAsTouched();
      return;
    }
    this.saving.set(true);
    this.api.void(payment.id, this.voidReason.value.trim()).subscribe({
      next: (voided) => {
        this.saving.set(false);
        this.voiding.set(null);
        this.messages.success(`Pago ${voided.number} anulado: vuelve a deberse.`);
        this.changed.emit();
      },
      error: (failure: unknown) => {
        this.saving.set(false);
        this.voiding.set(null);
        this.messages.error(problemMessage(failure));
      },
    });
  }

  /** What this payment paid of this purchase (a payment may also have paid others). */
  protected paidHere(payment: SupplierPayment): string {
    return (
      payment.allocations.find((allocation) => allocation.purchaseId === this.purchase().id)
        ?.amount ?? payment.amount
    );
  }

  private load(purchaseId: string): void {
    this.loadError.set('');
    this.api.list({ purchase: purchaseId, size: 100 }).subscribe({
      next: (page) => this.payments.set(page.content),
      error: (failure: unknown) => this.loadError.set(problemMessage(failure)),
    });
  }
}

/** A date of the form (yyyy-MM-dd) after today. */
function notFuture(control: AbstractControl<string>): ValidationErrors | null {
  return control.value && control.value > today() ? { future: true } : null;
}

/** An amount in cents, above 0 and up to what is owed. */
function amountErrors(control: AbstractControl<string>, balance: string): ValidationErrors | null {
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
