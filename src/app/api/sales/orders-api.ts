import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '../../core/config/app-config';
import {
  CancelInput,
  Menu,
  Order,
  OrderInput,
  OrderPage,
  OrderStatus,
  PaymentInput,
} from '../generated/sales';
import { queryParams } from '../inventory/query-params';

/** Query of GET /orders, newest first; the API does not take `sort` nor text. */
export interface OrderQuery {
  page?: number;
  size?: number;
  sort?: string;
  text?: string;
  status?: OrderStatus;
  customerId?: string;
  withBalance?: boolean;
}

/** The counter of the sales API: the menu, the orders and their payments. */
@Injectable({ providedIn: 'root' })
export class OrdersApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(APP_CONFIG).api.sales;

  /** The active dishes of the catalog, with their price, extras and portions in stock. */
  menu(): Observable<Menu> {
    return this.http.get<Menu>(`${this.base}/menu`);
  }

  list(query: OrderQuery = {}): Observable<OrderPage> {
    return this.http.get<OrderPage>(`${this.base}/orders`, {
      params: queryParams(query, ['sort', 'text']),
    });
  }

  get(id: string): Observable<Order> {
    return this.http.get<Order>(`${this.base}/orders/${id}`);
  }

  create(order: OrderInput): Observable<Order> {
    return this.http.post<Order>(`${this.base}/orders`, order);
  }

  /** Only while open; the lines are priced again with the catalog now. */
  update(id: string, order: OrderInput): Observable<Order> {
    return this.http.put<Order>(`${this.base}/orders/${id}`, order);
  }

  pay(id: string, payment: PaymentInput): Observable<Order> {
    return this.http.post<Order>(`${this.base}/orders/${id}/payments`, payment);
  }

  /** With something left to pay it needs a customer: a fiado. */
  deliver(id: string): Observable<Order> {
    return this.http.post<Order>(`${this.base}/orders/${id}/deliver`, null);
  }

  cancel(id: string, cancel: CancelInput): Observable<Order> {
    return this.http.post<Order>(`${this.base}/orders/${id}/cancel`, cancel);
  }
}
