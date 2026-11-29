import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '../../core/config/app-config';
import {
  Item,
  ItemCreate,
  ItemKind,
  ItemPage,
  ItemPatch,
  Yield,
  YieldCreate,
} from '../generated/inventory';
import { MERGE_PATCH, queryParams } from './query-params';

/** Query of GET /items; omitted fields use the defaults of the contract. */
export interface ItemQuery {
  page?: number;
  size?: number;
  /** `name` or `kind`, with `,asc` or `,desc`. */
  sort?: string;
  text?: string;
  kind?: ItemKind;
  /** Category id. */
  category?: string;
  active?: boolean;
}

/** Items and their yields, from the inventory API. */
@Injectable({ providedIn: 'root' })
export class ItemsApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(APP_CONFIG).api.inventory}/items`;

  list(query: ItemQuery = {}): Observable<ItemPage> {
    return this.http.get<ItemPage>(this.base, { params: queryParams(query) });
  }

  get(id: string): Observable<Item> {
    return this.http.get<Item>(`${this.base}/${id}`);
  }

  create(item: ItemCreate): Observable<Item> {
    return this.http.post<Item>(this.base, item);
  }

  /** Merge patch: only the fields present change; `gramsPerUnit: null` removes it. */
  update(id: string, changes: ItemPatch): Observable<Item> {
    return this.http.patch<Item>(`${this.base}/${id}`, changes, { headers: MERGE_PATCH });
  }

  /** Yield measurements, newest first. */
  yields(id: string): Observable<Yield[]> {
    return this.http.get<Yield[]>(`${this.base}/${id}/yields`);
  }

  recordYield(id: string, measurement: YieldCreate): Observable<Yield> {
    return this.http.post<Yield>(`${this.base}/${id}/yields`, measurement);
  }
}
