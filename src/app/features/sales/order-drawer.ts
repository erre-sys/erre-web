import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzDividerModule } from 'ng-zorro-antd/divider';
import { NzDrawerModule } from 'ng-zorro-antd/drawer';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzPopconfirmModule } from 'ng-zorro-antd/popconfirm';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { Order, PaymentMethod } from '../../api/generated/sales';
import { problemMessage } from '../../api/problem';
import { OrdersApi } from '../../api/sales/orders-api';
import { AuthService } from '../../core/auth/auth.service';
import { applyServerErrors, controlMessage } from '../../shared/forms/server-errors';
import { cents, money } from '../../shared/money/money';
import { METHOD_LABELS, METHODS, STATUS_COLORS, STATUS_LABELS } from './labels';

const MONEY = /^\d{1,5}(\.\d{1,2})?$/;

const MESSAGES: Record<string, string> = {
  required: 'Es obligatorio.',
  pattern: 'Un valor en dólares, con hasta dos decimales.',
  maxlength: 'Es demasiado largo.',
};

/**
 * An order: its lines, what it costs and what was paid. The cashier records payments (several
 * methods, with the change in cash), delivers it (with something left to pay it needs a customer:
 * a fiado) or cancels it while it has no payments.
 */
@Component({
  selector: 'erre-order-drawer',
  imports: [
    ReactiveFormsModule,
    NzDrawerModule,
    NzFormModule,
    NzInputModule,
    NzSelectModule,
    NzButtonModule,
    NzAlertModule,
    NzTagModule,
    NzDividerModule,
    NzPopconfirmModule,
  ],
  templateUrl: './order-drawer.html',
  styleUrl: './order-drawer.scss',
})
export class OrderDrawer {
  private readonly api = inject(OrdersApi);
  private readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder).nonNullable;

  /** The order to show, or null when closed. */
  readonly orderId = input<string | null>(null);
  readonly changed = output<Order>();
  readonly closed = output<void>();

  protected readonly order = signal<Order | null>(null);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly statuses = STATUS_LABELS;
  protected readonly colors = STATUS_COLORS;
  protected readonly methods = METHODS;
  protected readonly methodLabels = METHOD_LABELS;

  /** The cashier and the admin take the money, deliver and cancel. */
  protected readonly canPay = computed(
    () => this.auth.hasRole('ADMIN') || this.auth.hasRole('CAJERO'),
  );
  protected readonly owes = computed(() => {
    const order = this.order();
    return order !== null && cents(order.balance) > 0;
  });

  protected readonly payment = this.fb.group({
    method: ['CASH' as PaymentMethod, Validators.required],
    amount: ['', [Validators.required, Validators.pattern(MONEY)]],
    received: ['', Validators.pattern(MONEY)],
    reference: ['', Validators.maxLength(60)],
  });
  protected readonly cancelForm = this.fb.group({
    reason: ['', [Validators.required, Validators.maxLength(200)]],
  });

  /** The change in cash, worked out as the cashier types. */
  protected readonly change = signal('');

  constructor() {
    effect(() => {
      const id = this.orderId();
      this.error.set('');
      this.order.set(null);
      if (id !== null) {
        this.api.get(id).subscribe({
          next: (order) => this.show(order),
          error: (error) => this.error.set(problemMessage(error)),
        });
      }
    });
    this.payment.valueChanges.subscribe((value) => {
      const amount = value.amount ?? '';
      const received = value.received ?? '';
      this.change.set(
        value.method === 'CASH' && MONEY.test(amount) && MONEY.test(received)
          ? cents(received) >= cents(amount)
            ? money(cents(received) - cents(amount))
            : ''
          : '',
      );
    });
  }

  protected message(field: string): string {
    return controlMessage(this.payment.get(field), MESSAGES);
  }

  protected pay(): void {
    const order = this.order();
    if (!order || this.payment.invalid) {
      this.payment.markAllAsTouched();
      return;
    }
    const value = this.payment.getRawValue();
    this.run(
      this.api.pay(order.id, {
        method: value.method,
        amount: value.amount,
        received: value.method === 'CASH' && value.received ? value.received : null,
        reference: value.reference.trim() || null,
      }),
    );
  }

  protected deliver(): void {
    const order = this.order();
    if (order) {
      this.run(this.api.deliver(order.id));
    }
  }

  protected cancel(): void {
    const order = this.order();
    if (!order || this.cancelForm.invalid) {
      this.cancelForm.markAllAsTouched();
      return;
    }
    this.run(this.api.cancel(order.id, { reason: this.cancelForm.getRawValue().reason.trim() }));
  }

  private run(request: ReturnType<OrdersApi['get']>): void {
    this.saving.set(true);
    this.error.set('');
    request.subscribe({
      next: (order) => {
        this.saving.set(false);
        this.show(order);
        this.changed.emit(order);
      },
      error: (error) => {
        this.saving.set(false);
        if (!applyServerErrors(this.payment, error)) {
          this.error.set(problemMessage(error));
        }
      },
    });
  }

  private show(order: Order): void {
    this.order.set(order);
    this.payment.reset({ method: 'CASH', amount: order.balance, received: '', reference: '' });
    this.cancelForm.reset();
  }
}
