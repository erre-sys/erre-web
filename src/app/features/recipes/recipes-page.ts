import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzTooltipModule } from 'ng-zorro-antd/tooltip';
import { MealTime, RecipeMode, RecipeSummary } from '../../api/generated/recipes';
import { problemMessage } from '../../api/problem';
import { RecipeLookupsApi } from '../../api/recipes/recipe-lookups-api';
import { RecipeQuery, RecipesApi } from '../../api/recipes/recipes-api';
import { AuthService } from '../../core/auth/auth.service';
import { CellDef, Column, DataTable } from '../../shared/list/data-table';
import { pagedList } from '../../shared/list/paged-list';
import { RowActions } from '../../shared/list/row-actions';
import { MODE_LABELS, MODES } from './labels';

/**
 * Recipes: every preparation, with its ingredients and its cost. Paginated list with filters;
 * everyone opens a recipe, the ADMIN creates and (in)activates them.
 */
@Component({
  selector: 'erre-recipes-page',
  imports: [
    FormsModule,
    RouterLink,
    RowActions,
    DataTable,
    CellDef,
    NzButtonModule,
    NzIconModule,
    NzInputModule,
    NzSelectModule,
    NzTagModule,
    NzTooltipModule,
  ],
  templateUrl: './recipes-page.html',
})
export class RecipesPage {
  private readonly api = inject(RecipesApi);
  private readonly router = inject(Router);
  private readonly messages = inject(NzMessageService);
  private readonly auth = inject(AuthService);

  protected readonly canEdit = computed(() => this.auth.hasRole('ADMIN'));
  protected readonly modes = MODES;
  protected readonly modeLabels = MODE_LABELS;

  /** The API sorts recipes by name: no column sorts. */
  protected readonly list = pagedList(
    (query: RecipeQuery) => this.api.list(query),
    { active: true },
    [],
  );

  protected readonly mealTimes = signal<MealTime[]>([]);
  private readonly mealTimeNames = computed(
    () => new Map(this.mealTimes().map((mealTime) => [mealTime.id, mealTime.name])),
  );

  protected readonly columns = computed<Column<RecipeSummary>[]>(() => [
    { key: 'name', title: 'Nombre' },
    { key: 'mode', title: 'Cómo se prepara' },
    {
      key: 'mealTimeIds',
      title: 'Aplica para',
      value: (recipe) =>
        recipe.mealTimeIds
          .map((id) => this.mealTimeNames().get(id) ?? '')
          .filter(Boolean)
          .join(', '),
    },
    { key: 'currentVersion', title: 'Versión', align: 'right' },
    { key: 'author', title: 'Autor' },
    { key: 'active', title: 'Estado', activeLabels: ['Activa', 'Inactiva'] },
    { key: 'actions', title: 'Acciones', align: 'right' },
  ]);

  protected readonly id = (recipe: RecipeSummary) => recipe.id;
  protected readonly inactive = (recipe: RecipeSummary) => !recipe.active;
  protected readonly modeLabel = (recipe: RecipeSummary) => MODE_LABELS[recipe.mode];

  protected text = '';
  protected mode: RecipeMode | null = null;
  protected mealTime: string | null = null;
  protected active: boolean | null = true;

  constructor() {
    inject(RecipeLookupsApi)
      .mealTimes(true)
      .subscribe({ next: (mealTimes) => this.mealTimes.set(mealTimes) });
  }

  protected open(recipe: RecipeSummary): void {
    void this.router.navigate(['/recetas', recipe.id]);
  }

  protected toggleActive(recipe: RecipeSummary): void {
    this.api.update(recipe.id, { active: !recipe.active }).subscribe({
      next: (updated) => {
        this.messages.success(
          updated.active ? `«${updated.name}» está activa.` : `«${updated.name}» está inactiva.`,
        );
        this.list.reload();
      },
      error: (error: unknown) => this.messages.error(problemMessage(error)),
    });
  }
}
