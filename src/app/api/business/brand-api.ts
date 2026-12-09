import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '../../core/config/app-config';
import { Brand, BrandUpdate } from '../generated/business';

/** Brand of the business (erre-negocio). Types come from the contract (generated). */
@Injectable({ providedIn: 'root' })
export class BrandApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(APP_CONFIG).api.business}/brand`;

  /** Public: the brand of erre until the admin sets the one of the business. */
  get(): Observable<Brand> {
    return this.http.get<Brand>(this.base);
  }

  /** Only ADMIN. The whole brand: a color left out is removed. */
  update(brand: BrandUpdate): Observable<Brand> {
    return this.http.put<Brand>(this.base, brand);
  }
}
