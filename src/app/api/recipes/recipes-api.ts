import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '../../core/config/app-config';
import {
  Recipe,
  RecipeChanges,
  RecipeCost,
  RecipeCreate,
  RecipeFormula,
  RecipeMode,
  RecipePage,
  RecipeSummary,
  RecipeVersionSummary,
} from '../generated/recipes';
import { queryParams } from '../inventory/query-params';

/** Query of GET /recipes; the API sorts by name and does not take `sort`. */
export interface RecipeQuery {
  page?: number;
  size?: number;
  sort?: string;
  text?: string;
  mode?: RecipeMode;
  mealTimeId?: string;
  active?: boolean;
}

/** Recipes, their versions and their cost, from the recipes API. */
@Injectable({ providedIn: 'root' })
export class RecipesApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(APP_CONFIG).api.recipes}/recipes`;

  list(query: RecipeQuery = {}): Observable<RecipePage> {
    return this.http.get<RecipePage>(this.base, { params: queryParams(query, ['sort']) });
  }

  /** The recipe with its current version, or with the version asked for. */
  get(id: string, version?: number): Observable<Recipe> {
    return this.http.get<Recipe>(`${this.base}/${id}`, { params: versionParam(version) });
  }

  /** Versions, newest first. */
  versions(id: string): Observable<RecipeVersionSummary[]> {
    return this.http.get<RecipeVersionSummary[]>(`${this.base}/${id}/versions`);
  }

  /** Cost of a version, worked out now; only for who sees costs (ADMIN, CAJERO). */
  cost(id: string, version?: number): Observable<RecipeCost> {
    return this.http.get<RecipeCost>(`${this.base}/${id}/cost`, {
      params: versionParam(version),
    });
  }

  create(recipe: RecipeCreate): Observable<Recipe> {
    return this.http.post<Recipe>(this.base, recipe);
  }

  /** A new version of the formula; the older ones stay as they were. */
  newVersion(id: string, formula: RecipeFormula): Observable<Recipe> {
    return this.http.post<Recipe>(`${this.base}/${id}/versions`, formula);
  }

  /** Name, "aplica para" or (in)active, without a new version; only the fields sent change. */
  update(id: string, changes: RecipeChanges): Observable<RecipeSummary> {
    return this.http.patch<RecipeSummary>(`${this.base}/${id}`, changes);
  }
}

function versionParam(version?: number): HttpParams {
  return queryParams({ version });
}
