import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '../../core/config/app-config';
import {
  CostSettings,
  CostSettingsReplace,
  MealTime,
  MealTimeChanges,
  MealTimeCreate,
} from '../generated/recipes';

/** How the business costs its recipes, and its "aplica para". Only the ADMIN changes them. */
@Injectable({ providedIn: 'root' })
export class RecipeSettingsApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(APP_CONFIG).api.recipes;

  costSettings(): Observable<CostSettings> {
    return this.http.get<CostSettings>(`${this.base}/cost-settings`);
  }

  /** Replaces the settings whole, indirect costs included. */
  replaceCostSettings(settings: CostSettingsReplace): Observable<CostSettings> {
    return this.http.put<CostSettings>(`${this.base}/cost-settings`, settings);
  }

  createMealTime(mealTime: MealTimeCreate): Observable<MealTime> {
    return this.http.post<MealTime>(`${this.base}/meal-times`, mealTime);
  }

  /** Rename, move or (in)activate; only the fields sent change. */
  updateMealTime(id: string, changes: MealTimeChanges): Observable<MealTime> {
    return this.http.patch<MealTime>(`${this.base}/meal-times/${id}`, changes);
  }
}
