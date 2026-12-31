import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '../../core/config/app-config';
import { Alert, Batch, BatchCreate, BatchPage, BatchStatus } from '../generated/recipes';
import { queryParams } from '../inventory/query-params';

/** Query of GET /batches, newest first; the API does not take `sort`. */
export interface BatchQuery {
  page?: number;
  size?: number;
  sort?: string;
  recipeId?: string;
  status?: BatchStatus;
}

/**
 * Batches (tandas) of the recipes API. Registering one sends it to inventory, which answers in a
 * moment: the batch stays PENDING until then.
 */
@Injectable({ providedIn: 'root' })
export class BatchesApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(APP_CONFIG).api.recipes;

  list(query: BatchQuery = {}): Observable<BatchPage> {
    return this.http.get<BatchPage>(`${this.base}/batches`, {
      params: queryParams(query, ['sort']),
    });
  }

  get(id: string): Observable<Batch> {
    return this.http.get<Batch>(`${this.base}/batches/${id}`);
  }

  register(batch: BatchCreate): Observable<Batch> {
    return this.http.post<Batch>(`${this.base}/batches`, batch);
  }

  /** The alerts of recipes for the bell: rejected batches and batches without an answer. */
  alerts(): Observable<Alert[]> {
    return this.http.get<Alert[]>(`${this.base}/alerts`);
  }
}
