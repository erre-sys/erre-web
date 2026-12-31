import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzTooltipModule } from 'ng-zorro-antd/tooltip';
import { OrderPage, OrderStatus } from '../../api/generated/sales';
import { OrderQuery, OrdersApi } from '../../api/sales/orders-api';
import { CellDef, Column, DataTable } from '../../shared/list/data-table';
import { pagedList } from '../../shared/list/paged-list';
import { STATUS_COLORS, STATUS_LABELS, STATUSES } from './labels';
import { OrderDrawer } from './order-drawer';

type OrderRow = OrderPage['content'][number];

/** The orders, newest first: open ones to charge and deliver, and fiados still owed. */
@Component({
  selector: 'erre-orders-page',
  imports: [
    FormsModule,
    RouterLink,
    NzSelectModule,
    NzButtonModule,
    NzIconModule,
    NzTagModule,
    NzTooltipModule,
    DataTable,
    CellDef,
    OrderDrawer,
  ],
  template: `
    <div class="page-header">
      <div>
        <h1>Pedidos</h1>
        <p class="subtitle">
          Los abiertos se cobran y se entregan; los entregados con saldo son fiados.
        </p>
      </div>
      <a nz-button nzType="primary" routerLink="/ventas/mostrador">
        <nz-icon nzType="plus" />
        <span class="new-label">Nuevo pedido</span>
      </a>
    </div>

    <div class="toolbar">
      <nz-select
        class="filter"
        nzPlaceHolder="Estado"
        nzAllowClear
        aria-label="Estado"
        [(ngModel)]="status"
        (ngModelChange)="list.filter({ status: $event ?? undefined })"
      >
        @for (item of statuses; track item) {
          <nz-option [nzValue]="item" [nzLabel]="labels[item]" />
        }
      </nz-select>
      <nz-select
        class="filter"
        nzPlaceHolder="Saldo"
        nzAllowClear
        aria-label="Saldo"
        [(ngModel)]="withBalance"
        (ngModelChange)="list.filter({ withBalance: $event ?? undefined })"
      >
        <nz-option [nzValue]="true" nzLabel="Con saldo" />
        <nz-option [nzValue]="false" nzLabel="Pagados" />
      </nz-select>
      <button nz-button nz-tooltip nzTooltipTitle="Recargar" (click)="list.reload()">
        <nz-icon nzType="reload" />
      </button>
    </div>

    <erre-data-table
      [list]="list"
      [columns]="columns()"
      [trackBy]="id"
      totalLabel="pedidos"
      noResult="No hay pedidos con esos filtros"
    >
      <ng-template erreCell="number" let-order>
        <button nz-button nzType="link" class="row-link" (click)="open.set(order.id)">
          N.º {{ order.number }}
        </button>
      </ng-template>
      <ng-template erreCell="status" let-order>
        <nz-tag [nzColor]="color(order)">{{ label(order) }}</nz-tag>
      </ng-template>
    </erre-data-table>

    <erre-order-drawer [orderId]="open()" (changed)="list.reload()" (closed)="open.set(null)" />
  `,
})
export class OrdersPage {
  private readonly api = inject(OrdersApi);

  protected readonly labels = STATUS_LABELS;
  protected readonly colors = STATUS_COLORS;
  protected readonly statuses = STATUSES;

  protected readonly list = pagedList((query: OrderQuery) => this.api.list(query), {}, []);

  protected readonly columns = computed<Column<OrderRow>[]>(() => [
    { key: 'number', title: 'Pedido' },
    { key: 'createdAt', title: 'Fecha', value: (order) => localTime(order.createdAt) },
    { key: 'customerName', title: 'Cliente', value: (order) => order.customerName ?? '' },
    { key: 'status', title: 'Estado' },
    { key: 'total', title: 'Total', align: 'right', value: (order) => '$ ' + order.total },
    { key: 'balance', title: 'Falta', align: 'right', value: (order) => '$ ' + order.balance },
  ]);

  protected readonly id = (order: OrderRow) => order.id;

  protected status: OrderStatus | null = null;
  protected withBalance: boolean | null = null;

  protected readonly open = signal<string | null>(null);

  protected label(order: OrderRow): string {
    return this.labels[order.status];
  }

  protected color(order: OrderRow): string {
    return this.colors[order.status];
  }
}

/** The time of the browser, short: 31/12/2026 13:45. */
function localTime(instant: string): string {
  return new Date(instant).toLocaleString('es-EC', { dateStyle: 'short', timeStyle: 'short' });
}
