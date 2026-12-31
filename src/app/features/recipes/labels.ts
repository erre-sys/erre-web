import { BatchStatus, Dimension, RecipeCost, RecipeMode } from '../../api/generated/recipes';

/** Spanish names of how a recipe is made. */
export const MODE_LABELS: Record<RecipeMode, string> = {
  BATCH: 'Por tandas',
  TO_ORDER: 'Al momento',
};

/** What each mode means, for the form. */
export const MODE_HINTS: Record<RecipeMode, string> = {
  BATCH:
    'Se prepara por adelantado y queda en existencias como una preparación de inventario (ragú, masa).',
  TO_ORDER: 'Se arma al servir; sus ingredientes salen de inventario al vender (vinagreta).',
};

export const MODES = Object.keys(MODE_LABELS) as RecipeMode[];

/** Where the cost of a line comes from. */
export const SOURCE_LABELS: Record<RecipeCost['lines'][number]['source'], string> = {
  INVENTORY: 'Inventario',
  RECIPE: 'Subreceta',
  MISSING: 'Sin costo',
};

/** The base unit of each dimension: the API stores and answers quantities in it. */
export const BASE_UNIT: Record<Dimension, string> = { MASS: 'g', VOLUME: 'ml', COUNT: 'unit' };

/** The dimension of a quantity answered in a base unit: "g" → MASS. */
export function dimensionOfBase(unit: string): Dimension | null {
  const found = (Object.keys(BASE_UNIT) as Dimension[]).find((key) => BASE_UNIT[key] === unit);
  return found ?? null;
}

/** Spanish names of where a batch is. */
export const BATCH_STATUS_LABELS: Record<BatchStatus, string> = {
  PENDING: 'Esperando a inventario',
  APPLIED: 'Producida',
  REJECTED: 'Rechazada',
};

export const BATCH_STATUS_COLORS: Record<BatchStatus, string> = {
  PENDING: 'gold',
  APPLIED: 'green',
  REJECTED: 'red',
};

export const BATCH_STATUSES = Object.keys(BATCH_STATUS_LABELS) as BatchStatus[];
