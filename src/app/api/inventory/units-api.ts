import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '../../core/config/app-config';
import { Dimension, UnitPage } from '../generated/inventory';

/** Query of GET /units; omitted fields use the defaults of the contract. */
export interface UnitQuery {
  page?: number;
  size?: number;
  sort?: string;
  dimension?: Dimension;
  text?: string;
  active?: boolean;
}

/** Units of the inventory API. Types come from the contract (generated). */
@Injectable({ providedIn: 'root' })
export class UnitsApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(APP_CONFIG).api.inventory;

  list(query: UnitQuery = {}): Observable<UnitPage> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    }
    return this.http.get<UnitPage>(`${this.base}/units`, { params });
  }
}
