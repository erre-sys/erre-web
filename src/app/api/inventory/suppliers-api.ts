import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '../../core/config/app-config';
import { Supplier, SupplierCreate, SupplierPage, SupplierPatch } from '../generated/inventory';
import { MERGE_PATCH, queryParams } from './query-params';

/** Query of GET /suppliers; omitted fields use the defaults of the contract. */
export interface SupplierQuery {
  page?: number;
  size?: number;
  /** `legalName` or `tradeName`, with `,asc` or `,desc`. */
  sort?: string;
  /** Matches the legal name, the trade name or the identification number. */
  text?: string;
  active?: boolean;
}

/** Suppliers, from the inventory API. */
@Injectable({ providedIn: 'root' })
export class SuppliersApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(APP_CONFIG).api.inventory}/suppliers`;

  list(query: SupplierQuery = {}): Observable<SupplierPage> {
    return this.http.get<SupplierPage>(this.base, { params: queryParams(query) });
  }

  get(id: string): Observable<Supplier> {
    return this.http.get<Supplier>(`${this.base}/${id}`);
  }

  create(supplier: SupplierCreate): Observable<Supplier> {
    return this.http.post<Supplier>(this.base, supplier);
  }

  /**
   * Merge patch: only the fields present change; `null` removes an optional text. The
   * identification type and number go together.
   */
  update(id: string, changes: SupplierPatch): Observable<Supplier> {
    return this.http.patch<Supplier>(`${this.base}/${id}`, changes, { headers: MERGE_PATCH });
  }
}
