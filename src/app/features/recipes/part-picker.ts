import { Component, DestroyRef, computed, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { Observable, Subject, catchError, debounceTime, map, of, switchMap } from 'rxjs';
import { Ingredient } from '../../api/generated/recipes';
import { CHOICES, RecipeLookupsApi } from '../../api/recipes/recipe-lookups-api';
import { RecipesApi } from '../../api/recipes/recipes-api';
import { dimensionOfBase } from './labels';
import { Part } from './recipe-form';

/**
 * What can be picked: any ingredient, a preparation of inventory, any recipe, or a recipe made in
 * batches (the only ones that are produced).
 */
export type PartKind = 'item' | 'prepared' | 'recipe' | 'batch-recipe';

/** A result of the search; a recipe comes without its dimension until it is picked. */
type Choice = Omit<Part, 'dimension'> & Partial<Pick<Part, 'dimension'>>;

/**
 * Picks an ingredient or a recipe by searching the recipes API as the user types, so no list is
 * loaded whole. A recipe brings the dimension of what it yields, which its summary does not carry.
 */
@Component({
  selector: 'erre-part-picker',
  imports: [FormsModule, NzSelectModule],
  template: `
    <nz-select
      nzShowSearch
      nzServerSearch
      [nzPlaceHolder]="placeholder()"
      [nzDisabled]="disabled()"
      [nzLoading]="loading()"
      [nzStatus]="invalid() ? 'error' : ''"
      [attr.aria-label]="label()"
      [ngModel]="value()?.id"
      (ngModelChange)="pick($event)"
      (nzOnSearch)="search($event)"
      (nzOpenChange)="$event && search('')"
    >
      @for (option of options(); track option.id) {
        <nz-option [nzValue]="option.id" [nzLabel]="option.name" />
      }
    </nz-select>
  `,
  styles: `
    nz-select {
      width: 100%;
    }
  `,
})
export class PartPicker {
  private readonly lookups = inject(RecipeLookupsApi);
  private readonly recipes = inject(RecipesApi);

  readonly kind = input.required<PartKind>();
  readonly value = input<Part | null>(null);
  readonly disabled = input(false);
  readonly invalid = input(false);
  readonly label = input('');
  /** A recipe that may not be picked: the one being edited cannot contain itself. */
  readonly excludeId = input<string | null>(null);
  readonly picked = output<Part>();

  protected readonly loading = signal(false);
  private readonly found = signal<Choice[]>([]);
  private readonly texts = new Subject<string>();

  protected readonly placeholder = computed(() =>
    this.kind() === 'recipe' || this.kind() === 'batch-recipe'
      ? 'Busca una receta'
      : 'Busca un ingrediente',
  );

  /** The results, always with the value chosen, so its name shows. */
  protected readonly options = computed<Choice[]>(() => {
    const current = this.value();
    const results = this.found().filter((part) => part.id !== this.excludeId());
    return current && !results.some((part) => part.id === current.id)
      ? [current, ...results]
      : results;
  });

  constructor() {
    this.texts
      .pipe(
        debounceTime(250),
        switchMap((text) => {
          this.loading.set(true);
          return this.find(text.trim()).pipe(catchError(() => of<Choice[]>([])));
        }),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe((parts) => {
        this.loading.set(false);
        this.found.set(parts);
      });
  }

  protected search(text: string): void {
    this.texts.next(text);
  }

  protected pick(id: string): void {
    const part = this.options().find((option) => option.id === id);
    if (!part) {
      return;
    }
    if (part.dimension) {
      this.picked.emit({ ...part, dimension: part.dimension });
      return;
    }
    // The summary of a recipe does not say what it yields: the recipe does
    this.recipes.get(id).subscribe((recipe) => {
      const dimension = dimensionOfBase(recipe.version.yield.unit);
      if (dimension) {
        this.picked.emit({ id, name: recipe.name, dimension });
      }
    });
  }

  private find(text: string): Observable<Choice[]> {
    switch (this.kind()) {
      case 'recipe':
      case 'batch-recipe':
        return this.recipes
          .list({
            text,
            active: true,
            size: CHOICES,
            ...(this.kind() === 'batch-recipe' ? { mode: 'BATCH' as const } : {}),
          })
          .pipe(map((page) => page.content.map(({ id, name }) => ({ id, name }))));
      case 'prepared':
        return this.lookups.ingredients(text, 'PREPARED').pipe(map(toParts));
      default:
        return this.lookups.ingredients(text).pipe(map(toParts));
    }
  }
}

function toParts(ingredients: Ingredient[]): Choice[] {
  return ingredients.map((item) => ({
    id: item.itemId,
    name: item.name,
    dimension: item.dimension,
  }));
}
