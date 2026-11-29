import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '../../core/config/app-config';
import { Dimension, Unit, UnitCreate, UnitPage, UnitPatch } from '../generated/inventory';

/** Query of GET /units; omitted fields use the defaults of the contract. */
export interface UnitQuery {
  page?: number;
  size?: number;
  /** Field and direction, for example `name,desc`. */
  sort?: string;
  dimension?: Dimension;
  text?: string;
  active?: boolean;
}

/** PATCH bodies are JSON Merge Patch (RFC 7396), as the contract requires. */
const MERGE_PATCH = new HttpHeaders({ 'Content-Type': 'application/merge-patch+json' });

/** Units of the inventory API. Types come from the contract (generated). */
@Injectable({ providedIn: 'root' })
export class UnitsApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(APP_CONFIG).api.inventory}/units`;

  list(query: UnitQuery = {}): Observable<UnitPage> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    }
    return this.http.get<UnitPage>(this.base, { params });
  }

  get(code: string): Observable<Unit> {
    return this.http.get<Unit>(`${this.base}/${encodeURIComponent(code)}`);
  }

  create(unit: UnitCreate): Observable<Unit> {
    return this.http.post<Unit>(this.base, unit);
  }

  /** Only the fields present change: name and active. */
  update(code: string, changes: UnitPatch): Observable<Unit> {
    return this.http.patch<Unit>(`${this.base}/${encodeURIComponent(code)}`, changes, {
      headers: MERGE_PATCH,
    });
  }
}
