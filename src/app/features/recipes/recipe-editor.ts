import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzInputNumberModule } from 'ng-zorro-antd/input-number';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzRadioModule } from 'ng-zorro-antd/radio';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzSpinModule } from 'ng-zorro-antd/spin';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzTooltipModule } from 'ng-zorro-antd/tooltip';
import { Observable, concat, forkJoin, map, of, switchMap, toArray } from 'rxjs';
import {
  Dimension,
  MealTime,
  Recipe,
  RecipeVersionSummary,
  Unit,
} from '../../api/generated/recipes';
import { problemCode, problemFieldErrors, problemMessage } from '../../api/problem';
import { RecipeLookupsApi } from '../../api/recipes/recipe-lookups-api';
import { RecipesApi } from '../../api/recipes/recipes-api';
import { AuthService } from '../../core/auth/auth.service';
import { applyServerErrors, controlMessage } from '../../shared/forms/server-errors';
import { BASE_UNIT, MODE_HINTS, MODE_LABELS, MODES } from './labels';
import { PartPicker } from './part-picker';
import { RecipeCostPanel } from './recipe-cost-panel';
import {
  FORMULA_FIELDS,
  HEADER_FIELDS,
  LINES_MAX,
  LineKind,
  NAME_MAX,
  NOTE_MAX,
  Part,
  RecipeFormValue,
  controlOf,
  createBody,
  formValue,
  formulaBody,
  lineForm,
  linesOf,
  recipeForm,
} from './recipe-form';

/** What the form says under a field, by the error it has. */
const MESSAGES: Record<string, string> = {
  required: 'Es obligatorio.',
  maxlength: 'Es demasiado largo.',
  pattern: 'Un número con hasta 6 decimales.',
  positive: 'Debe ser mayor que cero.',
  min: 'No puede ser negativo.',
  max: 'Es demasiado grande.',
};

/**
 * A recipe: its header (name, how it is made, "aplica para") and its formula (what it yields, the
 * portion, the minutes and the ingredients). Saving a new formula keeps the old one as a version;
 * an older version is shown read only. The ADMIN edits; everyone reads; who sees costs gets the
 * cost of the version shown at the side.
 */
@Component({
  selector: 'erre-recipe-editor',
  imports: [
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    PartPicker,
    RecipeCostPanel,
    NzAlertModule,
    NzButtonModule,
    NzFormModule,
    NzIconModule,
    NzInputModule,
    NzInputNumberModule,
    NzRadioModule,
    NzSelectModule,
    NzSpinModule,
    NzTagModule,
    NzTooltipModule,
  ],
  templateUrl: './recipe-editor.html',
  styleUrl: './recipe-editor.scss',
})
export class RecipeEditor {
  private readonly api = inject(RecipesApi);
  private readonly lookups = inject(RecipeLookupsApi);
  private readonly router = inject(Router);
  private readonly messages = inject(NzMessageService);
  private readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);

  /** Route parameter: the recipe id, or nothing for a new one. */
  readonly id = input<string>();

  protected readonly recipe = signal<Recipe | null>(null);
  protected readonly versions = signal<RecipeVersionSummary[]>([]);
  protected readonly units = signal<Unit[]>([]);
  protected readonly mealTimes = signal<MealTime[]>([]);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal('');

  protected readonly modes = MODES;
  protected readonly modeLabels = MODE_LABELS;
  protected readonly modeHints = MODE_HINTS;
  protected readonly nameMax = NAME_MAX;
  protected readonly noteMax = NOTE_MAX;
  protected readonly linesMax = LINES_MAX;

  protected readonly isAdmin = computed(() => this.auth.hasRole('ADMIN'));
  protected readonly seesCosts = computed(
    () => this.auth.hasRole('ADMIN') || this.auth.hasRole('CAJERO'),
  );
  /** The version on screen is the current one: older versions are history. */
  protected readonly isCurrent = computed(() => {
    const recipe = this.recipe();
    return !recipe || recipe.version.number === recipe.currentVersion;
  });
  protected readonly editable = computed(() => this.isAdmin() && this.isCurrent());

  protected readonly form = recipeForm(this.fb);
  protected readonly lines = linesOf(this.form);

  /** The formula on screen differs from the saved one: saving makes a new version. */
  protected readonly formulaChanged = signal(false);
  private readonly value = signal<RecipeFormValue>(this.form.getRawValue());

  /** Units of what the recipe yields: those of its produced item for a BATCH recipe. */
  protected readonly yieldUnits = computed(() => {
    const value = this.value();
    const produced = value.mode === 'BATCH' ? value.producedItem?.dimension : undefined;
    return produced ? this.unitsOf(produced) : this.units();
  });
  /** Units of the portion: the dimension of what the recipe yields. */
  protected readonly portionUnits = computed(() => {
    const dimension = this.dimensionOf(this.value().yieldUnit);
    return dimension ? this.unitsOf(dimension) : [];
  });

  constructor() {
    this.lookups.units().subscribe((units) => this.units.set(units.filter((unit) => unit.active)));
    this.lookups.mealTimes().subscribe((mealTimes) => this.mealTimes.set(mealTimes));
    // As typing does, the code marks a field dirty before changing its value
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.value.set(this.form.getRawValue());
      this.formulaChanged.set(this.anyDirty(FORMULA_FIELDS));
    });
    effect(() => {
      const id = this.id();
      if (id) {
        this.load(id);
      } else {
        this.startNew();
      }
    });
  }

  // --- Lines ---------------------------------------------------------------------------------

  protected addLine(kind: LineKind): void {
    this.lines.markAsDirty();
    this.lines.push(lineForm(this.fb, kind));
  }

  protected removeLine(index: number): void {
    this.lines.markAsDirty();
    this.lines.removeAt(index);
  }

  protected lineKind(line: AbstractControl): LineKind {
    return line.get('kind')?.value as LineKind;
  }

  protected linePart(line: AbstractControl): Part | null {
    return line.get('part')?.value as Part | null;
  }

  /** Units of the line: those of what it uses. */
  protected lineUnits(line: AbstractControl): Unit[] {
    const part = this.linePart(line);
    return part ? this.unitsOf(part.dimension) : [];
  }

  /** A line picks what it uses; its unit starts as the base unit of that dimension. */
  protected onPart(line: AbstractControl, part: Part): void {
    line.get('part')?.markAsDirty();
    line.get('part')?.setValue(part);
    const unit = line.get('unit');
    if (this.dimensionOf(unit?.value as string) !== part.dimension) {
      unit?.setValue(BASE_UNIT[part.dimension]);
    }
  }

  // --- Header --------------------------------------------------------------------------------

  /** A recipe made to order produces no item. */
  protected onMode(): void {
    if (this.form.controls.mode.value === 'TO_ORDER') {
      this.form.controls.producedItem.setValue(null);
    }
    this.form.controls.producedItem.updateValueAndValidity();
  }

  /** A BATCH recipe yields in the dimension of the item it produces. */
  protected onProduced(part: Part): void {
    this.form.controls.producedItem.markAsDirty();
    this.form.controls.producedItem.setValue(part);
    if (this.dimensionOf(this.form.controls.yieldUnit.value) !== part.dimension) {
      this.form.controls.yieldUnit.setValue(BASE_UNIT[part.dimension]);
      this.onYieldUnit();
    }
  }

  /** The portion is measured like the yield. */
  protected onYieldUnit(): void {
    const yieldUnit = this.form.controls.yieldUnit.value;
    if (this.dimensionOf(this.form.controls.portionUnit.value) !== this.dimensionOf(yieldUnit)) {
      this.form.controls.portionUnit.setValue(yieldUnit);
    }
  }

  // --- Versions ------------------------------------------------------------------------------

  protected showVersion(number: number): void {
    const recipe = this.recipe();
    if (recipe) {
      this.load(recipe.id, number);
    }
  }

  // --- Saving --------------------------------------------------------------------------------

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.error.set('');
    const value = this.form.getRawValue();
    const recipe = this.recipe();
    if (!recipe) {
      this.api.create(createBody(value)).subscribe({
        next: (created) => {
          this.saving.set(false);
          this.messages.success(`Receta «${created.name}» creada.`);
          void this.router.navigate(['/recetas', created.id], { replaceUrl: true });
        },
        error: (error: unknown) => this.failed(error),
      });
      return;
    }
    this.saveChanges(recipe, value).subscribe({
      next: (done) => {
        this.saving.set(false);
        this.messages.success(
          done.includes('version') ? 'Nueva versión guardada.' : 'Cambios guardados.',
        );
        this.load(recipe.id);
      },
      error: (error: unknown) => this.failed(error),
    });
  }

  /** The header without a new version, then the formula as a new version: only what changed. */
  private saveChanges(recipe: Recipe, value: RecipeFormValue): Observable<string[]> {
    const steps: Observable<string>[] = [];
    if (this.anyDirty(HEADER_FIELDS)) {
      steps.push(
        this.api
          .update(recipe.id, { name: value.name.trim(), mealTimeIds: value.mealTimeIds })
          .pipe(map(() => 'header')),
      );
    }
    if (this.formulaChanged()) {
      steps.push(this.api.newVersion(recipe.id, formulaBody(value)).pipe(map(() => 'version')));
    }
    return steps.length ? concat(...steps).pipe(toArray()) : of([]);
  }

  private failed(error: unknown): void {
    this.saving.set(false);
    if (problemCode(error) === 'VALIDATION_FAILED') {
      const aliases = Object.fromEntries(
        Object.keys(problemFieldErrors(error)).map((field) => [field, controlOf(field)]),
      );
      if (applyServerErrors(this.form, error, aliases)) {
        return;
      }
    }
    this.error.set(problemMessage(error));
  }

  /** The message under a control: from the server, or from the checks of the form. */
  protected message(control: AbstractControl | null): string {
    return controlMessage(control, MESSAGES);
  }

  // --- Loading -------------------------------------------------------------------------------

  private startNew(): void {
    this.recipe.set(null);
    this.versions.set([]);
    this.lines.clear();
    this.lines.push(lineForm(this.fb));
    // Only the ADMIN creates recipes; the API checks it again
    if (this.editable()) {
      this.form.enable();
    } else {
      this.form.disable();
    }
    this.form.markAsPristine();
  }

  private load(id: string, version?: number): void {
    this.loading.set(true);
    this.error.set('');
    forkJoin({ recipe: this.api.get(id, version), versions: this.api.versions(id) })
      .pipe(
        switchMap(({ recipe, versions }) =>
          this.producedItem(recipe).pipe(map((produced) => ({ recipe, versions, produced }))),
        ),
      )
      .subscribe({
        next: ({ recipe, versions, produced }) => {
          this.loading.set(false);
          this.show(recipe, versions, produced);
        },
        error: (error: unknown) => {
          this.loading.set(false);
          this.error.set(problemMessage(error));
        },
      });
  }

  /** The name and dimension of the item a BATCH recipe produces: the recipe has only its id. */
  private producedItem(recipe: Recipe): Observable<Part | null> {
    if (!recipe.producedItemId) {
      return of(null);
    }
    return this.lookups
      .ingredient(recipe.producedItemId)
      .pipe(map((item) => ({ id: item.itemId, name: item.name, dimension: item.dimension })));
  }

  private show(recipe: Recipe, versions: RecipeVersionSummary[], produced: Part | null): void {
    this.recipe.set(recipe);
    this.versions.set(versions);
    const value = formValue(recipe, produced);
    this.lines.clear();
    for (const line of value.lines) {
      this.lines.push(lineForm(this.fb, line.kind));
    }
    this.form.reset(value);
    if (this.editable()) {
      this.form.enable();
      // How it is made and what it produces are fixed once the recipe exists
      this.form.controls.mode.disable();
      this.form.controls.producedItem.disable();
    } else {
      this.form.disable();
    }
    this.formulaChanged.set(false);
  }

  // --- Helpers -------------------------------------------------------------------------------

  private anyDirty(fields: readonly string[]): boolean {
    return fields.some((field) => this.form.get(field)?.dirty);
  }

  private unitsOf(dimension: Dimension): Unit[] {
    return this.units().filter((unit) => unit.dimension === dimension);
  }

  private dimensionOf(code: string): Dimension | null {
    return this.units().find((unit) => unit.code === code)?.dimension ?? null;
  }

  protected group(control: AbstractControl): FormGroup {
    return control as FormGroup;
  }
}
