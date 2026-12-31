import { OrderStatus, PaymentMethod } from '../../api/generated/sales';

export const STATUS_LABELS: Record<OrderStatus, string> = {
  OPEN: 'Abierto',
  DELIVERED: 'Entregado',
  CANCELLED: 'Anulado',
};

export const STATUS_COLORS: Record<OrderStatus, string> = {
  OPEN: 'blue',
  DELIVERED: 'green',
  CANCELLED: 'default',
};

export const METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: 'Efectivo',
  TRANSFER: 'Transferencia',
  CARD: 'Tarjeta',
};

export const METHODS = Object.keys(METHOD_LABELS) as PaymentMethod[];
export const STATUSES = Object.keys(STATUS_LABELS) as OrderStatus[];
