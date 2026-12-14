import { AbstractControl, FormArray, FormBuilder, Validators } from '@angular/forms';
import {
  Dimension,
  Recipe,
  RecipeCreate,
  RecipeFormula,
  RecipeMode,
} from '../../api/generated/recipes';
import { dimensionOfBase } from './labels';

/** A quantity as the recipes API takes it: up to 13 digits and 6 decimals. */
export const AMOUNT = /^\d{1,13}(\.\d{1,6})?$/;

/** The limits of the API, so the form says it before sending. */
export const NAME_MAX = 80;
export const NOTE_MAX = 2000;
export const LINES_MAX = 50;
export const MINUTES_MAX = 10_000;

/** What a line uses: an ingredient of inventory or another recipe. */
export type LineKind = 'item' | 'recipe';

/** What a line points to, as the picker gives it. */
export interface Part {
  id: string;
  name: string;
  /** What it is measured in: the units of the line are of this dimension. */
  dimension: Dimension;
}

export interface LineValue {
  kind: LineKind;
  part: Part | null;
  quantity: string;
  unit: string;
}

export interface RecipeFormValue {
  name: string;
  mode: RecipeMode;
  producedItem: Part | null;
  mealTimeIds: string[];
  yieldQuantity: string;
  yieldUnit: string;
  portionQuantity: string;
  portionUnit: string;
  minutes: number;
  note: string;
  lines: LineValue[];
}

/** The fields of the header: they change without a new version. */
export const HEADER_FIELDS = ['name', 'mealTimeIds'] as const;

/** The fields of the formula: changing any of them saves a new version. */
export const FORMULA_FIELDS = [
  'yieldQuantity',
  'yieldUnit',
  'portionQuantity',
  'portionUnit',
  'minutes',
  'note',
  'lines',
] as const;

/** Fields of the API whose control in the form has another name. */
const RENAMED: Record<string, string> = {
  producedItemId: 'producedItem',
  'yield.quantity': 'yieldQuantity',
  'yield.unit': 'yieldUnit',
  'portionSize.quantity': 'portionQuantity',
  'portionSize.unit': 'portionUnit',
};

/**
 * The control that shows an error of the API. The API names the formula of a new recipe
 * `formula.…` and that of a new version without the prefix; a line is `lines[1]` and what it uses
 * is `lines[1].itemId` or `.recipeId`, all shown on the picker of the line (`lines[1].part`).
 */
export function controlOf(field: string): string {
  const inFormula = field.replace(/^formula\./, '');
  const line = /^lines\[(\d+)\](?:\.(itemId|recipeId))?$/.exec(inFormula);
  if (line) {
    return `lines[${line[1]}].part`;
  }
  return RENAMED[inFormula] ?? inFormula;
}

function positive(control: AbstractControl<string>): { positive: true } | null {
  return control.value && AMOUNT.test(control.value) && Number(control.value) <= 0
    ? { positive: true }
    : null;
}

/** A BATCH recipe says which preparation of inventory it produces. */
function producedByBatch(control: AbstractControl<Part | null>): { required: true } | null {
  return control.parent?.get('mode')?.value === 'BATCH' && !control.value
    ? { required: true }
    : null;
}

/** A quantity over zero, with up to 6 decimals. */
function quantityControl(fb: FormBuilder) {
  return fb.nonNullable.control('', [Validators.required, Validators.pattern(AMOUNT), positive]);
}

/** The form of a recipe: header, formula and its lines. */
export function recipeForm(fb: FormBuilder) {
  const nonNullable = fb.nonNullable;
  return nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(NAME_MAX)]],
    mode: nonNullable.control<RecipeMode>('TO_ORDER'),
    producedItem: fb.control<Part | null>(null, producedByBatch),
    mealTimeIds: nonNullable.control<string[]>([]),
    yieldQuantity: quantityControl(fb),
    yieldUnit: ['', Validators.required],
    portionQuantity: quantityControl(fb),
    portionUnit: ['', Validators.required],
    minutes: [0, [Validators.required, Validators.min(0), Validators.max(MINUTES_MAX)]],
    note: ['', Validators.maxLength(NOTE_MAX)],
    lines: nonNullable.array<LineForm>([], [Validators.required, Validators.maxLength(LINES_MAX)]),
  });
}

export type RecipeForm = ReturnType<typeof recipeForm>;
export type LineForm = ReturnType<typeof lineForm>;

/** One line: an ingredient or a recipe, and how much of it. */
export function lineForm(fb: FormBuilder, kind: LineKind = 'item') {
  return fb.nonNullable.group({
    kind: fb.nonNullable.control<LineKind>(kind),
    part: fb.control<Part | null>(null, Validators.required),
    quantity: quantityControl(fb),
    unit: ['', Validators.required],
  });
}

export function linesOf(form: RecipeForm): FormArray<LineForm> {
  return form.controls.lines;
}

/** The formula as the API takes it (POST /recipes/{id}/versions, and inside POST /recipes). */
export function formulaBody(value: RecipeFormValue): RecipeFormula {
  const note = value.note.trim();
  return {
    yield: { quantity: value.yieldQuantity, unit: value.yieldUnit },
    portionSize: { quantity: value.portionQuantity, unit: value.portionUnit },
    minutes: value.minutes,
    ...(note ? { note } : {}),
    lines: value.lines.map((line) => ({
      ...(line.kind === 'item' ? { itemId: line.part?.id } : { recipeId: line.part?.id }),
      quantity: line.quantity,
      unit: line.unit,
    })),
  };
}

/** A new recipe as the API takes it (POST /recipes). */
export function createBody(value: RecipeFormValue): RecipeCreate {
  return {
    name: value.name.trim(),
    mode: value.mode,
    ...(value.mode === 'BATCH' && value.producedItem
      ? { producedItemId: value.producedItem.id }
      : {}),
    mealTimeIds: value.mealTimeIds,
    formula: formulaBody(value),
  };
}

/**
 * A version of a recipe in the form, as the API answers it: in base units (g, ml, unit). The
 * produced item comes with its name from `producedItemName`, which the API does not repeat.
 */
export function formValue(recipe: Recipe, producedItem: Part | null): RecipeFormValue {
  const version = recipe.version;
  return {
    name: recipe.name,
    mode: recipe.mode,
    producedItem,
    mealTimeIds: [...recipe.mealTimeIds],
    yieldQuantity: version.yield.quantity,
    yieldUnit: version.yield.unit,
    portionQuantity: version.portionSize.quantity,
    portionUnit: version.portionSize.unit,
    minutes: version.minutes,
    note: version.note ?? '',
    lines: version.lines.map((line) => ({
      kind: line.recipeId ? 'recipe' : 'item',
      part: {
        id: (line.recipeId ?? line.itemId) as string,
        name: line.name,
        dimension: dimensionOfBase(line.quantity.unit) ?? 'MASS',
      },
      quantity: line.quantity.quantity,
      unit: line.quantity.unit,
    })),
  };
}
