import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '../../core/config/app-config';
import {
  AdjustmentInput,
  Movement,
  MovementPage,
  OutputInput,
  Production,
  ProductionInput,
  ProductionPage,
  StockPage,
} from '../generated/inventory';
import { queryParams } from './query-params';

/** Query of GET /stock, by item name. */
export interface StockQuery {
  page?: number;
  size?: number;
  /** Not sent: the list is always by item name. */
  sort?: string;
  text?: string;
  category?: string;
  /** Only the items below their minimum. */
  low?: boolean;
  active?: boolean;
}

/** Query of the kardex of an item, newest first. */
export interface MovementQuery {
  page?: number;
  size?: number;
  sort?: string;
  text?: string;
  from?: string;
  to?: string;
}

/** Stock, kardex, exits, adjustments and productions of the inventory API. */
@Injectable({ providedIn: 'root' })
export class StockApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(APP_CONFIG).api.inventory;

  list(query: StockQuery = {}): Observable<StockPage> {
    return this.http.get<StockPage>(`${this.base}/stock`, {
      params: queryParams(query, ['sort']),
    });
  }

  movements(itemId: string, query: MovementQuery = {}): Observable<MovementPage> {
    return this.http.get<MovementPage>(`${this.base}/items/${itemId}/movements`, {
      params: queryParams(query, ['sort', 'text']),
    });
  }

  output(exit: OutputInput): Observable<Movement> {
    return this.http.post<Movement>(`${this.base}/stock-outputs`, exit);
  }

  adjust(adjustment: AdjustmentInput): Observable<Movement> {
    return this.http.post<Movement>(`${this.base}/stock-adjustments`, adjustment);
  }

  productions(
    query: { page?: number; size?: number; item?: string } = {},
  ): Observable<ProductionPage> {
    return this.http.get<ProductionPage>(`${this.base}/productions`, {
      params: queryParams(query),
    });
  }

  produce(production: ProductionInput): Observable<Production> {
    return this.http.post<Production>(`${this.base}/productions`, production);
  }
}
