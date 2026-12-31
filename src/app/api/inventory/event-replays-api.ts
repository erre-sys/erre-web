import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '../../core/config/app-config';
import { EventReplay } from '../generated/inventory';

/**
 * The initial load of the services that keep a copy of inventory (recipes): inventory publishes
 * again every unit, ingredient and cost. Only the ADMIN; calling it again is harmless.
 */
@Injectable({ providedIn: 'root' })
export class EventReplaysApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(APP_CONFIG).api.inventory}/event-replays`;

  replay(): Observable<EventReplay> {
    return this.http.post<EventReplay>(this.base, null);
  }
}
