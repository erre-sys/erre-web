import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '../../core/config/app-config';
import { EventReplay } from '../generated/recipes';

/**
 * The initial load of the services that keep a copy of the recipes (the catalog): recipes
 * publishes again every recipe with its cost. Only the ADMIN; calling it again is harmless.
 */
@Injectable({ providedIn: 'root' })
export class RecipeReplaysApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(APP_CONFIG).api.recipes}/event-replays`;

  replay(): Observable<EventReplay> {
    return this.http.post<EventReplay>(this.base, null);
  }
}
