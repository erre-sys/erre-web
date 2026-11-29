import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '../../core/config/app-config';
import { ItemCategory, ItemCategoryCreate, ItemCategoryPatch } from '../generated/inventory';
import { MERGE_PATCH, queryParams } from './query-params';

/** Item categories (Vegetales, Abarrotes...), sorted by name. */
@Injectable({ providedIn: 'root' })
export class CategoriesApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(APP_CONFIG).api.inventory}/item-categories`;

  /** All the categories; `active` filters by state. */
  list(active?: boolean): Observable<ItemCategory[]> {
    return this.http.get<ItemCategory[]>(this.base, { params: queryParams({ active }) });
  }

  create(category: ItemCategoryCreate): Observable<ItemCategory> {
    return this.http.post<ItemCategory>(this.base, category);
  }

  update(id: string, changes: ItemCategoryPatch): Observable<ItemCategory> {
    return this.http.patch<ItemCategory>(`${this.base}/${id}`, changes, { headers: MERGE_PATCH });
  }
}
