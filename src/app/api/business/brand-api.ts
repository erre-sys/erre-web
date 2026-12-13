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

  /**
   * Public address of the logo. The version goes in the address, so the browser never shows an old
   * logo from its cache after a change.
   */
  logoUrl(version: string): string {
    return `${this.base}/logo?v=${encodeURIComponent(version)}`;
  }

  /** Only ADMIN. The image itself as the body; erre-negocio checks its type from the bytes. */
  updateLogo(file: Blob): Observable<Brand> {
    return this.http.put<Brand>(`${this.base}/logo`, file, {
      headers: { 'Content-Type': file.type },
    });
  }

  /** Only ADMIN. Without a logo, nothing changes. */
  deleteLogo(): Observable<Brand> {
    return this.http.delete<Brand>(`${this.base}/logo`);
  }
}
