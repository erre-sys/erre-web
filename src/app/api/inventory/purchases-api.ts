import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '../../core/config/app-config';
import { Purchase, PurchaseInput, PurchasePage, PurchaseStatus } from '../generated/inventory';
import { queryParams } from './query-params';

/** Query of GET /purchases; newest first. */
export interface PurchaseQuery {
  page?: number;
  size?: number;
  /** Not sent: the list is always newest first. */
  sort?: string;
  text?: string;
  status?: PurchaseStatus;
  /** Supplier id. */
  supplier?: string;
  /** Dates as `yyyy-MM-dd`, both included. */
  from?: string;
  to?: string;
  /** Confirmed and still owed (true) or fully paid (false). */
  payable?: boolean;
  /** Still owed and already due. */
  overdue?: boolean;
}

/** Purchases of the inventory API: drafts, confirmation and void. */
@Injectable({ providedIn: 'root' })
export class PurchasesApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(APP_CONFIG).api.inventory}/purchases`;

  list(query: PurchaseQuery = {}): Observable<PurchasePage> {
    return this.http.get<PurchasePage>(this.base, {
      params: queryParams(query, ['sort', 'text']),
    });
  }

  get(id: string): Observable<Purchase> {
    return this.http.get<Purchase>(`${this.base}/${id}`);
  }

  create(purchase: PurchaseInput): Observable<Purchase> {
    return this.http.post<Purchase>(this.base, purchase);
  }

  /** Replaces a draft whole (header and lines). */
  replace(id: string, purchase: PurchaseInput): Observable<Purchase> {
    return this.http.put<Purchase>(`${this.base}/${id}`, purchase);
  }

  /** Puts the stock in at the cost of each line. */
  confirm(id: string): Observable<Purchase> {
    return this.http.post<Purchase>(`${this.base}/${id}/confirm`, null);
  }

  /** A confirmed purchase takes its stock back out. */
  void(id: string, reason: string): Observable<Purchase> {
    return this.http.post<Purchase>(`${this.base}/${id}/void`, { reason });
  }
}
