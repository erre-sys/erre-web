import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '../../core/config/app-config';
import {
  Dish,
  DishCreate,
  DishPage,
  DishUpdate,
  ExtraInput,
  PriceChange,
  PriceHistory,
  RecipeCopyList,
} from '../generated/catalog';
import { queryParams } from '../inventory/query-params';

/** Query of GET /dishes; the API sorts by name and does not take `sort`. */
export interface DishQuery {
  page?: number;
  size?: number;
  sort?: string;
  text?: string;
  published?: boolean;
  active?: boolean;
  available?: boolean;
}

/** The dishes of the catalog API: what is sold, at what price, with which extras. */
@Injectable({ providedIn: 'root' })
export class DishesApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(APP_CONFIG).api.catalog;

  list(query: DishQuery = {}): Observable<DishPage> {
    const { text, ...rest } = query;
    return this.http.get<DishPage>(`${this.base}/dishes`, {
      params: queryParams({ ...rest, q: text }, ['sort']),
    });
  }

  get(id: string): Observable<Dish> {
    return this.http.get<Dish>(`${this.base}/dishes/${id}`);
  }

  create(dish: DishCreate): Observable<Dish> {
    return this.http.post<Dish>(`${this.base}/dishes`, dish);
  }

  /** Replaces what the dish shows: every field is sent. */
  update(id: string, dish: DishUpdate): Observable<Dish> {
    return this.http.put<Dish>(`${this.base}/dishes/${id}`, dish);
  }

  changePrice(id: string, price: PriceChange): Observable<Dish> {
    return this.http.put<Dish>(`${this.base}/dishes/${id}/price`, price);
  }

  /** Every price the dish had, newest first. */
  prices(id: string): Observable<PriceHistory> {
    return this.http.get<PriceHistory>(`${this.base}/dishes/${id}/prices`);
  }

  addExtra(id: string, extra: ExtraInput): Observable<Dish> {
    return this.http.post<Dish>(`${this.base}/dishes/${id}/extras`, extra);
  }

  updateExtra(id: string, extraId: string, extra: ExtraInput): Observable<Dish> {
    return this.http.put<Dish>(`${this.base}/dishes/${id}/extras/${extraId}`, extra);
  }

  /** The recipes copied from erre-recetas, to choose one for a dish or an extra. */
  recipes(): Observable<RecipeCopyList> {
    return this.http.get<RecipeCopyList>(`${this.base}/recipes`);
  }
}
