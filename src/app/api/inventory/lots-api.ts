import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '../../core/config/app-config';
import { Alert, LotPage } from '../generated/inventory';
import { queryParams } from './query-params';

/** Query of GET /lots; the lot that expires first first. */
export interface LotQuery {
  page?: number;
  size?: number;
  /** Not sent: the list is always by expiry. */
  sort?: string;
  text?: string;
  /** Item id. */
  item?: string;
  /** Only lots that expire on or before this day (`yyyy-MM-dd`), expired ones included. */
  expiringBy?: string;
}

/** Lots with stock left, and the alerts of the bell. */
@Injectable({ providedIn: 'root' })
export class LotsApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(APP_CONFIG).api.inventory;

  list(query: LotQuery = {}): Observable<LotPage> {
    return this.http.get<LotPage>(`${this.base}/lots`, {
      params: queryParams(query, ['sort', 'text']),
    });
  }

  /** Lots expired, purchases overdue, low stock... from the most urgent. */
  alerts(): Observable<Alert[]> {
    return this.http.get<Alert[]>(`${this.base}/alerts`);
  }
}
