import { Dimension, ItemKind } from '../../api/generated/inventory';

/** Spanish names of the dimensions of a unit. */
export const DIMENSION_LABELS: Record<Dimension, string> = {
  MASS: 'Masa',
  VOLUME: 'Volumen',
  COUNT: 'Conteo',
};

/** The base unit of each dimension: every factor is expressed in it. */
export const DIMENSION_BASE: Record<Dimension, string> = {
  MASS: 'g',
  VOLUME: 'ml',
  COUNT: 'unit',
};

/** How a quantity in the base unit is read: 1000 g, 240 ml, 12 unidades. */
export const DIMENSION_BASE_LABEL: Record<Dimension, string> = {
  MASS: 'g',
  VOLUME: 'ml',
  COUNT: 'unidades',
};

export const DIMENSIONS = Object.keys(DIMENSION_LABELS) as Dimension[];

/** Spanish names of the item kinds. */
export const KIND_LABELS: Record<ItemKind, string> = {
  PURCHASED: 'Comprado',
  PREPARED: 'Elaborado',
};

export const KINDS = Object.keys(KIND_LABELS) as ItemKind[];
