import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '../../core/config/app-config';
import { Customer, CustomerInput, CustomerPage } from '../generated/sales';
import { queryParams } from '../inventory/query-params';

/** Query of GET /customers; the API sorts by name and does not take `sort`. */
export interface CustomerQuery {
  page?: number;
  size?: number;
  sort?: string;
  text?: string;
  active?: boolean;
  withBalance?: boolean;
}

/** Customers of the sales API, with what they owe. */
@Injectable({ providedIn: 'root' })
export class CustomersApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(APP_CONFIG).api.sales}/customers`;

  list(query: CustomerQuery = {}): Observable<CustomerPage> {
    const { text, ...rest } = query;
    return this.http.get<CustomerPage>(this.base, {
      params: queryParams({ ...rest, q: text }, ['sort']),
    });
  }

  get(id: string): Observable<Customer> {
    return this.http.get<Customer>(`${this.base}/${id}`);
  }

  create(customer: CustomerInput): Observable<Customer> {
    return this.http.post<Customer>(this.base, customer);
  }

  update(id: string, customer: CustomerInput): Observable<Customer> {
    return this.http.put<Customer>(`${this.base}/${id}`, customer);
  }
}
