import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzDescriptionsModule } from 'ng-zorro-antd/descriptions';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzModalModule } from 'ng-zorro-antd/modal';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzTableModule } from 'ng-zorro-antd/table';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzTooltipModule } from 'ng-zorro-antd/tooltip';
import {
  Payable,
  PaymentStatus,
  Supplier,
  SupplierPayment,
} from '../../../api/generated/inventory';
import { PaymentQuery, PaymentsApi } from '../../../api/inventory/payments-api';
import { SuppliersApi } from '../../../api/inventory/suppliers-api';
import { problemMessage } from '../../../api/problem';
import { AuthService } from '../../../core/auth/auth.service';
import { CellDef, Column, DataTable } from '../../../shared/list/data-table';
import { pagedList } from '../../../shared/list/paged-list';
import { PAYMENT_METHOD_LABELS, PAYMENT_STATUS } from '../labels';
import { day } from '../purchases/purchases-page';
import { PaymentForm } from './payment-form';

/**
 * Payments to suppliers: what is owed to each one (with what is overdue) and the payments made,
 * newest first. The ADMIN registers a payment, from the top or from the row of a supplier, and
 * voids one: what it paid is owed again.
 */
@Component({
  selector: 'erre-payments-page',
  imports: [
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    NzAlertModule,
    NzButtonModule,
    NzDescriptionsModule,
    NzFormModule,
    NzIconModule,
    NzInputModule,
    NzModalModule,
    NzSelectModule,
    NzTableModule,
    NzTagModule,
    NzTooltipModule,
    DataTable,
    CellDef,
    PaymentForm,
  ],
  styles: `
    .payables {
      margin-bottom: 1.5rem;
    }
    .overdue {
      color: #cf1322;
      font-weight: 600;
    }
    h2 {
      font-size: 1.1rem;
      margin: 0 0 0.75rem;
    }
  `,
  templateUrl: './payments-page.html',
})
export class PaymentsPage {
  private readonly api = inject(PaymentsApi);
  private readonly auth = inject(AuthService);
  private readonly messages = inject(NzMessageService);

  protected readonly canPay = computed(() => this.auth.hasRole('ADMIN'));
  protected readonly suppliers = signal<Supplier[]>([]);
  protected readonly payables = signal<Payable[]>([]);
  protected readonly payablesError = signal('');
  protected readonly statuses = Object.keys(PAYMENT_STATUS) as PaymentStatus[];
  protected readonly statusLabel = (status: PaymentStatus) => PAYMENT_STATUS[status].label;
  protected readonly status = (payment: SupplierPayment) => PAYMENT_STATUS[payment.status];
  protected readonly method = (payment: SupplierPayment) => PAYMENT_METHOD_LABELS[payment.method];
  protected readonly day = day;
  protected readonly owesOverdue = (payable: Payable) => payable.overdue !== '0.00';

  protected readonly list = pagedList(
    (query: PaymentQuery) => this.api.list(query),
    { size: 20 },
    [],
  );

  protected readonly columns: Column<SupplierPayment>[] = [
    { key: 'number', title: 'Nº' },
    { key: 'date', title: 'Fecha', value: (payment) => day(payment.date) },
    { key: 'supplier', title: 'Proveedor', value: (payment) => payment.supplier.legalName },
    { key: 'method', title: 'Forma', value: (payment) => PAYMENT_METHOD_LABELS[payment.method] },
    { key: 'reference', title: 'Referencia', value: (payment) => payment.reference ?? '—' },
    { key: 'amount', title: 'Monto', align: 'right', value: (payment) => `$ ${payment.amount}` },
    { key: 'status', title: 'Estado' },
    { key: 'actions', title: 'Acciones', align: 'right' },
  ];

  protected readonly id = (payment: SupplierPayment) => payment.id;
  protected readonly inactive = (payment: SupplierPayment) => payment.status === 'VOIDED';

  protected statusFilter: PaymentStatus | null = null;
  protected supplierFilter: string | null = null;
  protected from = '';
  protected to = '';

  /** The dialog to register a payment, and the supplier it starts with. */
  protected readonly formVisible = signal(false);
  protected readonly formSupplier = signal<string | null>(null);

  /** The payment shown in detail, and the one being voided. */
  protected readonly shown = signal<SupplierPayment | null>(null);
  protected readonly voiding = signal<SupplierPayment | null>(null);
  protected readonly saving = signal(false);
  protected readonly voidReason = inject(FormBuilder).nonNullable.control('', [
    Validators.required,
    Validators.maxLength(200),
  ]);

  constructor() {
    inject(SuppliersApi)
      .list({ size: 100, sort: 'legalName,asc' })
      .subscribe({ next: (page) => this.suppliers.set(page.content) });
    this.loadPayables();
    const supplier = inject(ActivatedRoute).snapshot.queryParamMap.get('proveedor');
    if (supplier && this.canPay()) {
      this.pay(supplier);
    }
  }

  protected pay(supplierId: string | null = null): void {
    this.formSupplier.set(supplierId);
    this.formVisible.set(true);
  }

  protected paid(): void {
    this.formVisible.set(false);
    this.refresh();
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
        this.messages.success(`Pago ${voided.number} anulado: sus compras vuelven a deberse.`);
        this.refresh();
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.voiding.set(null);
        this.messages.error(problemMessage(error));
      },
    });
  }

  protected refresh(): void {
    this.list.reload();
    this.loadPayables();
  }

  private loadPayables(): void {
    this.payablesError.set('');
    this.api.payables().subscribe({
      next: (payables) => this.payables.set(payables),
      error: (error: unknown) => this.payablesError.set(problemMessage(error)),
    });
  }
}
