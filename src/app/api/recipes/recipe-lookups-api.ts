import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { APP_CONFIG } from '../../core/config/app-config';
import { Ingredient, IngredientPage, MealTime, Unit } from '../generated/recipes';
import { queryParams } from '../inventory/query-params';

/** How many choices a search brings: enough to pick from, without loading the whole list. */
export const CHOICES = 20;

/**
 * What a recipe is written with, as recipes knows it (its copy of inventory): units, ingredients
 * and the "aplica para". The ids and dimensions are the ones the recipes API checks.
 */
@Injectable({ providedIn: 'root' })
export class RecipeLookupsApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(APP_CONFIG).api.recipes;

  /** All the units, by dimension and size; the screen keeps the active ones. */
  units(): Observable<Unit[]> {
    return this.http.get<Unit[]>(`${this.base}/units`);
  }

  /** Active ingredients whose name contains the text, ignoring case and accents. */
  ingredients(text: string, kind?: Ingredient['kind']): Observable<Ingredient[]> {
    return this.http
      .get<IngredientPage>(`${this.base}/ingredients`, {
        params: queryParams({ text, kind, active: true, size: CHOICES }),
      })
      .pipe(map((page) => page.content));
  }

  ingredient(itemId: string): Observable<Ingredient> {
    return this.http.get<Ingredient>(`${this.base}/ingredients/${itemId}`);
  }

  /** The "aplica para" (Desayuno, Almuerzo...), in their order. */
  mealTimes(includeInactive = false): Observable<MealTime[]> {
    return this.http.get<MealTime[]>(`${this.base}/meal-times`, {
      params: queryParams({ includeInactive: includeInactive || undefined }),
    });
  }
}
