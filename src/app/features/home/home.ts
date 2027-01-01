import { Component, DestroyRef, Signal, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzCardModule } from 'ng-zorro-antd/card';
import { NzIconModule } from 'ng-zorro-antd/icon';
import {
  Observable,
  Subject,
  catchError,
  filter,
  fromEvent,
  interval,
  map,
  merge,
  of,
  startWith,
  switchMap,
} from 'rxjs';
import { CustomersApi } from '../../api/sales/customers-api';
import { OrdersApi } from '../../api/sales/orders-api';
import { SummaryApi } from '../../api/sales/summary-api';
import { Alert, AlertsService } from '../../core/alerts/alerts.service';
import { AuthService } from '../../core/auth/auth.service';
import { BrandService } from '../../core/brand/brand.service';
import { METHOD_LABELS } from '../sales/labels';
import { OrderDrawer } from '../sales/order-drawer';

/** Every how long the cards ask again, besides when the tab comes back into view. */
export const EVERY = 60_000;

/** How many rows each card lists; the rest is "and N more". */
const ROWS = 5;

/** The time zone of the business: what "today" means in the greeting. */
const ZONE = 'America/Guayaquil';

/**
 * What a card shows: its last answer, and whether the last time it asked it failed. A card that
 * fails keeps showing its last answer; only without any it shows the error.
 */
interface Live<T> {
  value: Signal<T | null>;
  failed: Signal<boolean>;
}

/** A quick action of the greeting, for the roles that may do it. */
interface Action {
  label: string;
  icon: string;
  link: string;
  roles?: string[];
}

const ACTIONS: Action[] = [
  { label: 'Nuevo pedido', icon: 'shop', link: '/ventas/mostrador' },
  {
    label: 'Nueva compra',
    icon: 'shopping-cart',
    link: '/inventario/compras/nueva',
    roles: ['ADMIN', 'CAJERO'],
  },
  { label: 'Registrar tanda', icon: 'fire', link: '/recetas/tandas' },
];

/** Who handles the money of the counter: they see the figures of the day and the fiados. */
const MONEY = ['ADMIN', 'CAJERO'];

/**
 * The start page: what to do now. Each card answers one question of the day and takes to where it
 * is solved. Each card asks its own service: if one fails, the others still work. The cards a role
 * may not see are not asked for; the APIs check the permissions again.
 */
@Component({
  selector: 'erre-home',
  imports: [NzButtonModule, NzCardModule, NzIconModule, RouterLink, OrderDrawer],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
  private readonly auth = inject(AuthService);
  private readonly brand = inject(BrandService);
  private readonly ordersApi = inject(OrdersApi);
  private readonly customersApi = inject(CustomersApi);
  private readonly summaryApi = inject(SummaryApi);
  private readonly alertsService = inject(AlertsService);
  private readonly destroyRef = inject(DestroyRef);

  /** Asks every card again now, as when an order changes in the drawer. */
  private readonly reload = new Subject<void>();

  protected readonly rows = ROWS;
  protected readonly methodLabels = METHOD_LABELS;

  protected readonly handlesMoney = this.hasAny(MONEY);
  protected readonly isAdmin = this.hasAny(['ADMIN']);

  protected readonly actions = ACTIONS.filter(
    (action) => !action.roles || this.hasAny(action.roles),
  );

  protected readonly greeting = greetingFor(new Date());
  protected readonly name = this.auth.username;
  protected readonly businessName = computed(() => this.brand.name());
  protected readonly today = new Intl.DateTimeFormat('es-EC', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: ZONE,
  }).format(new Date());

  protected readonly summary = this.live(this.handlesMoney, () => this.summaryApi.day());
  protected readonly open = this.live(true, () =>
    this.ordersApi.list({ status: 'OPEN', size: ROWS }),
  );
  protected readonly menu = this.live(true, () => this.ordersApi.menu());
  protected readonly alerts = this.live(this.isAdmin, () => this.alertsService.all());
  protected readonly debtors = this.live(this.handlesMoney, () =>
    this.customersApi.list({ withBalance: true, size: ROWS }),
  );

  /** The dishes by batches with portions, the fewest first: what runs out first. */
  protected readonly ready = computed(() =>
    (this.menu.value() ?? [])
      .filter((dish) => dish.mode === 'BATCH' && dish.available && (dish.portionsInStock ?? 0) > 0)
      .sort((a, b) => (a.portionsInStock ?? 0) - (b.portionsInStock ?? 0)),
  );

  /** What may not be offered: sold out by hand, or by batches without portions. */
  protected readonly soldOut = computed(() =>
    (this.menu.value() ?? []).filter((dish) => !dish.available),
  );

  /** The dishes made to order that may be offered. */
  protected readonly toOrder = computed(
    () =>
      (this.menu.value() ?? []).filter((dish) => dish.mode === 'TO_ORDER' && dish.available).length,
  );

  /** The order open in the drawer, or null. */
  protected readonly orderId = signal<string | null>(null);

  protected go(alert: Alert): void {
    this.alertsService.go(alert);
  }

  protected refresh(): void {
    this.reload.next();
  }

  private hasAny(roles: string[]): boolean {
    return roles.some((role) => this.auth.hasRole(role));
  }

  /**
   * Asks now, every minute, when the tab comes back into view and when something changes here. An
   * answer that is late is dropped when the next question leaves.
   */
  private live<T>(when: boolean, ask: () => Observable<T>): Live<T> {
    const value = signal<T | null>(null);
    const failed = signal(false);
    if (when) {
      const visible = fromEvent(document, 'visibilitychange').pipe(
        filter(() => document.visibilityState === 'visible'),
      );
      merge(interval(EVERY), visible, this.reload)
        .pipe(
          startWith(null),
          switchMap(() =>
            ask().pipe(
              map((answer) => ({ answer })),
              catchError(() => of(null)),
            ),
          ),
          takeUntilDestroyed(this.destroyRef),
        )
        .subscribe((result) => {
          if (result && result.answer !== null) {
            value.set(result.answer);
            failed.set(false);
          } else {
            failed.set(true);
          }
        });
    }
    return { value, failed };
  }
}

/** Good morning until noon, good afternoon until seven, then good evening. */
export function greetingFor(now: Date): string {
  const hour = Number(
    new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: ZONE }).format(
      now,
    ),
  );
  if (hour < 12) {
    return 'Buenos días';
  }
  return hour < 19 ? 'Buenas tardes' : 'Buenas noches';
}
