import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '../../core/config/app-config';
import {
  Payable,
  PaymentStatus,
  SupplierPayment,
  SupplierPaymentInput,
  SupplierPaymentPage,
} from '../generated/inventory';
import { queryParams } from './query-params';

/** Query of GET /supplier-payments; newest first. */
export interface PaymentQuery {
  page?: number;
  size?: number;
  /** Not sent: the list is always newest first. */
  sort?: string;
  text?: string;
  /** Supplier id. */
  supplier?: string;
  /** Purchase id: only the payments that paid it. */
  purchase?: string;
  status?: PaymentStatus;
  /** Dates as `yyyy-MM-dd`, both included. */
  from?: string;
  to?: string;
}

/** Payments to suppliers and what is owed to them. A record only: no money moves through erre. */
@Injectable({ providedIn: 'root' })
export class PaymentsApi {
  private readonly http = inject(HttpClient);
  private readonly config = inject(APP_CONFIG);
  private readonly base = `${this.config.api.inventory}/supplier-payments`;

  list(query: PaymentQuery = {}): Observable<SupplierPaymentPage> {
    return this.http.get<SupplierPaymentPage>(this.base, {
      params: queryParams(query, ['sort', 'text']),
    });
  }

  get(id: string): Observable<SupplierPayment> {
    return this.http.get<SupplierPayment>(`${this.base}/${id}`);
  }

  /** Pays one or more confirmed purchases of the same supplier, partly or whole. */
  register(payment: SupplierPaymentInput): Observable<SupplierPayment> {
    return this.http.post<SupplierPayment>(this.base, payment);
  }

  /** What the payment paid is owed again. */
  void(id: string, reason: string): Observable<SupplierPayment> {
    return this.http.post<SupplierPayment>(`${this.base}/${id}/void`, { reason });
  }

  /** What is owed to each supplier, by the nearest due date. */
  payables(): Observable<Payable[]> {
    return this.http.get<Payable[]>(`${this.config.api.inventory}/payables`);
  }
}
