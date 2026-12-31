import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzCardModule } from 'ng-zorro-antd/card';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { Customer, Menu, Order } from '../../api/generated/sales';
import { problemFieldErrors, problemMessage } from '../../api/problem';
import { CustomersApi } from '../../api/sales/customers-api';
import { OrdersApi } from '../../api/sales/orders-api';
import { cents, money } from '../../shared/money/money';
import { CustomerForm } from './customer-form';
import { OrderDrawer } from './order-drawer';

type MenuDish = Menu[number];

/** A line of the order being taken. */
interface CartLine {
  dish: MenuDish;
  quantity: number;
  extraIds: string[];
}

/**
 * The counter: the menu on one side, the order on the other. Tapping a dish adds it; the server
 * prices it again with the catalog and checks the portions when the order is taken. Then the
 * order opens to charge it and deliver it.
 */
@Component({
  selector: 'erre-counter-page',
  imports: [
    FormsModule,
    NzCardModule,
    NzButtonModule,
    NzIconModule,
    NzInputModule,
    NzSelectModule,
    NzTagModule,
    NzAlertModule,
    CustomerForm,
    OrderDrawer,
  ],
  templateUrl: './counter-page.html',
  styleUrl: './counter-page.scss',
})
export class CounterPage {
  private readonly orders = inject(OrdersApi);
  private readonly customersApi = inject(CustomersApi);
  private readonly messages = inject(NzMessageService);

  protected readonly menu = signal<Menu>([]);
  protected readonly customers = signal<Customer[]>([]);
  protected readonly lines = signal<CartLine[]>([]);
  protected readonly error = signal('');
  protected readonly lineErrors = signal<Record<string, string>>({});
  protected readonly saving = signal(false);
  protected readonly loading = signal(true);
  protected readonly filter = signal('');

  protected customerId: string | null = null;
  protected note = '';

  protected readonly customerFormVisible = signal(false);
  /** The order just taken, open to charge and deliver it. */
  protected readonly taken = signal<string | null>(null);

  protected readonly shown = computed(() => {
    const text = this.filter().trim().toLowerCase();
    return this.menu().filter((dish) => !text || dish.name.toLowerCase().includes(text));
  });

  /** An estimate as the seller adds dishes; the server works out the real total. */
  protected readonly total = computed(() =>
    money(this.lines().reduce((sum, line) => sum + this.lineCents(line) * line.quantity, 0)),
  );

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.orders.menu().subscribe({
      next: (menu) => {
        this.menu.set(menu);
        this.loading.set(false);
      },
      error: (error) => {
        this.loading.set(false);
        this.error.set(problemMessage(error));
      },
    });
    this.customersApi.list({ active: true, size: 100 }).subscribe({
      next: (page) => this.customers.set(page.content),
    });
  }

  protected add(dish: MenuDish): void {
    if (!dish.available) {
      return;
    }
    const lines = this.lines();
    const index = lines.findIndex(
      (line) => line.dish.dishId === dish.dishId && !line.extraIds.length,
    );
    if (index >= 0) {
      this.change(index, 1);
    } else {
      this.lines.set([...lines, { dish, quantity: 1, extraIds: [] }]);
    }
  }

  protected change(index: number, delta: number): void {
    const lines = [...this.lines()];
    const quantity = lines[index].quantity + delta;
    if (quantity <= 0) {
      lines.splice(index, 1);
    } else {
      lines[index] = { ...lines[index], quantity: Math.min(quantity, 100) };
    }
    this.lines.set(lines);
  }

  protected setExtras(index: number, extraIds: string[]): void {
    const lines = [...this.lines()];
    lines[index] = { ...lines[index], extraIds };
    this.lines.set(lines);
  }

  protected lineTotal(line: CartLine): string {
    return money(this.lineCents(line) * line.quantity);
  }

  protected take(): void {
    if (!this.lines().length) {
      return;
    }
    this.saving.set(true);
    this.error.set('');
    this.lineErrors.set({});
    this.orders
      .create({
        customerId: this.customerId,
        note: this.note.trim() || null,
        lines: this.lines().map((line) => ({
          dishId: line.dish.dishId,
          quantity: line.quantity,
          extraIds: line.extraIds,
        })),
      })
      .subscribe({
        next: (order) => {
          this.saving.set(false);
          this.messages.success(`Pedido N.º ${order.number} tomado.`);
          this.reset();
          this.taken.set(order.id);
        },
        error: (error) => {
          this.saving.set(false);
          this.lineErrors.set(problemFieldErrors(error));
          this.error.set(problemMessage(error));
          this.load();
        },
      });
  }

  protected onCustomerSaved(customer: Customer): void {
    this.customerFormVisible.set(false);
    this.customers.set([...this.customers(), customer]);
    this.customerId = customer.id;
  }

  protected onOrderChanged(order: Order): void {
    if (order.status !== 'OPEN') {
      this.load();
    }
  }

  private reset(): void {
    this.lines.set([]);
    this.customerId = null;
    this.note = '';
  }

  private lineCents(line: CartLine): number {
    const extras = line.dish.extras
      .filter((extra) => line.extraIds.includes(extra.id))
      .reduce((sum, extra) => sum + cents(extra.price), 0);
    return cents(line.dish.price) + extras;
  }
}
