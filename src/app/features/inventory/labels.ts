import {
  Dimension,
  IdentificationType,
  ItemKind,
  MovementType,
  PaymentMethod,
  PaymentStatus,
  PurchasePaymentStatus,
  PurchaseStatus,
} from '../../api/generated/inventory';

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
  PREPARED: 'Preparación',
};

export const KINDS = Object.keys(KIND_LABELS) as ItemKind[];

/** Spanish names of the identification types of a supplier. */
export const IDENTIFICATION_LABELS: Record<IdentificationType, string> = {
  RUC: 'RUC',
  CEDULA: 'Cédula',
  PASSPORT: 'Pasaporte',
};

export const IDENTIFICATION_TYPES = Object.keys(IDENTIFICATION_LABELS) as IdentificationType[];

/** Format of the number of each identification type (only the format, not the check digit). */
export const IDENTIFICATION_FORMAT: Record<IdentificationType, { pattern: RegExp; hint: string }> =
  {
    RUC: { pattern: /^\d{13}$/, hint: '13 dígitos.' },
    CEDULA: { pattern: /^\d{10}$/, hint: '10 dígitos.' },
    PASSPORT: { pattern: /^[A-Za-z0-9]{1,20}$/, hint: 'Hasta 20 letras y números.' },
  };

/** Spanish names of the states of a purchase, and the color of their tag. */
export const PURCHASE_STATUS: Record<PurchaseStatus, { label: string; color: string }> = {
  DRAFT: { label: 'Borrador', color: 'default' },
  CONFIRMED: { label: 'Confirmada', color: 'green' },
  VOIDED: { label: 'Anulada', color: 'red' },
};

/** Spanish names of the kinds of movement of the kardex. */
export const MOVEMENT_LABELS: Record<MovementType, string> = {
  PURCHASE: 'Compra',
  PURCHASE_VOID: 'Compra anulada',
  CONSUMPTION: 'Consumo',
  WASTE: 'Merma',
  ADJUSTMENT: 'Ajuste',
  PRODUCTION_INPUT: 'Consumo en producción',
  PRODUCTION_OUTPUT: 'Producción',
};

/** VAT rates offered in a purchase line; any other can be typed. */
export const VAT_RATES = ['15', '5', '0'];

/** How much of a confirmed purchase is paid, and the color of its tag. */
export const PURCHASE_PAYMENT: Record<PurchasePaymentStatus, { label: string; color: string }> = {
  UNPAID: { label: 'Por pagar', color: 'orange' },
  PARTIAL: { label: 'Parcial', color: 'gold' },
  PAID: { label: 'Pagada', color: 'green' },
};

/** Spanish names of the ways a supplier is paid. */
export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: 'Efectivo',
  TRANSFER: 'Transferencia',
  CHECK: 'Cheque',
  CARD: 'Tarjeta',
};

export const PAYMENT_METHODS = Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[];

/** Spanish names of the states of a payment, and the color of their tag. */
export const PAYMENT_STATUS: Record<PaymentStatus, { label: string; color: string }> = {
  ACTIVE: { label: 'Activo', color: 'green' },
  VOIDED: { label: 'Anulado', color: 'red' },
};
