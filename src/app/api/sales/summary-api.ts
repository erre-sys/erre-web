import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '../../core/config/app-config';
import { DaySummary } from '../generated/sales';

/** What a day of the counter sold, collected and gave on credit (only CAJERO and ADMIN). */
@Injectable({ providedIn: 'root' })
export class SummaryApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(APP_CONFIG).api.sales;

  /** The day as `2027-01-01`; today in the time zone of the business when missing. */
  day(date?: string): Observable<DaySummary> {
    return this.http.get<DaySummary>(`${this.base}/summary`, {
      params: date ? { date } : {},
    });
  }
}
