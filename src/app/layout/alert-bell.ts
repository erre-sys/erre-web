import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { NzBadgeModule } from 'ng-zorro-antd/badge';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzPopoverModule } from 'ng-zorro-antd/popover';
import { catchError, filter, interval, merge, of, startWith, switchMap } from 'rxjs';
import { Alert } from '../api/generated/inventory';
import { LotsApi } from '../api/inventory/lots-api';

/** Where each alert takes, to look at what it is about. */
const TARGETS: Record<Alert['kind'], { path: string; query?: Record<string, string> }> = {
  LOT_EXPIRED: { path: '/inventario/vencimientos', query: { vencen: '0' } },
  LOT_EXPIRING: { path: '/inventario/vencimientos', query: { vencen: '7' } },
  LOW_STOCK: { path: '/inventario/existencias', query: { bajo: '1' } },
  PURCHASE_OVERDUE: { path: '/inventario/compras', query: { pago: 'vencidas' } },
  PURCHASE_DUE: { path: '/inventario/compras', query: { pago: 'por-pagar' } },
};

/** Every how long the bell asks again, besides on each navigation. */
const EVERY = 5 * 60_000;

/**
 * The bell of the header: lots expired or about to, purchases due, stock below its minimum. The
 * API decides what each user sees; the bell shows the most urgent first and takes to the list.
 */
@Component({
  selector: 'erre-alert-bell',
  imports: [NzBadgeModule, NzButtonModule, NzIconModule, NzPopoverModule],
  styles: `
    .alerts {
      list-style: none;
      margin: 0;
      padding: 0;
      max-width: 22rem;
    }
    .alert {
      display: flex;
      gap: 0.5rem;
      width: 100%;
      padding: 0.5rem;
      border: 0;
      border-radius: 6px;
      background: none;
      text-align: left;
      cursor: pointer;
      font: inherit;
    }
    .alert:hover,
    .alert:focus-visible {
      background: #f5f5f5;
    }
    .danger {
      color: #cf1322;
    }
    .warning {
      color: #d46b08;
    }
    .title {
      display: block;
      font-weight: 600;
    }
    .detail {
      color: rgba(0, 0, 0, 0.65);
    }
    .empty {
      margin: 0;
      color: rgba(0, 0, 0, 0.45);
    }
  `,
  template: `
    <ng-template #content>
      @if (alerts().length === 0) {
        <p class="empty">Nada pendiente por ahora.</p>
      } @else {
        <ul class="alerts">
          @for (alert of alerts(); track alert.kind) {
            <li>
              <button type="button" class="alert" (click)="go(alert)">
                <nz-icon
                  [nzType]="alert.severity === 'DANGER' ? 'exclamation-circle' : 'warning'"
                  [class.danger]="alert.severity === 'DANGER'"
                  [class.warning]="alert.severity === 'WARNING'"
                />
                <span>
                  <span class="title">{{ alert.title }}</span>
                  <span class="detail">{{ alert.detail }}</span>
                </span>
              </button>
            </li>
          }
        </ul>
      }
    </ng-template>
    <nz-badge [nzCount]="total()" [nzOverflowCount]="99" nzSize="small">
      <button
        nz-button
        nzType="text"
        nz-popover
        nzPopoverTitle="Avisos"
        nzPopoverTrigger="click"
        nzPopoverPlacement="bottomRight"
        [nzPopoverContent]="content"
        [(nzPopoverVisible)]="open"
        [attr.aria-label]="total() ? 'Avisos: ' + total() : 'Avisos'"
      >
        <nz-icon nzType="bell" />
      </button>
    </nz-badge>
  `,
})
export class AlertBell {
  private readonly api = inject(LotsApi);
  private readonly router = inject(Router);

  protected readonly alerts = signal<Alert[]>([]);
  protected readonly total = signal(0);
  protected open = false;

  constructor() {
    const navigations = this.router.events.pipe(filter((event) => event instanceof NavigationEnd));
    merge(interval(EVERY), navigations)
      .pipe(
        startWith(null),
        switchMap(() => this.api.alerts().pipe(catchError(() => of(null)))),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe((alerts) => {
        // Without an answer the bell keeps what it had
        if (alerts) {
          this.alerts.set(alerts);
          this.total.set(alerts.reduce((sum, alert) => sum + alert.count, 0));
        }
      });
  }

  protected go(alert: Alert): void {
    this.open = false;
    const target = TARGETS[alert.kind];
    void this.router.navigate([target.path], { queryParams: target.query });
  }
}
