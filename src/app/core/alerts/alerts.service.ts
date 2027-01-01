import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, forkJoin, map, of } from 'rxjs';
import { Alert as InventoryAlert } from '../../api/generated/inventory';
import { Alert as RecipesAlert } from '../../api/generated/recipes';
import { LotsApi } from '../../api/inventory/lots-api';
import { BatchesApi } from '../../api/recipes/batches-api';

/** An alert of inventory or of recipes: both services answer the same shape. */
export type Alert = InventoryAlert | RecipesAlert;

/** Where each alert takes, to look at what it is about. */
const TARGETS: Record<Alert['kind'], { path: string; query?: Record<string, string> }> = {
  LOT_EXPIRED: { path: '/inventario/vencimientos', query: { vencen: '0' } },
  LOT_EXPIRING: { path: '/inventario/vencimientos', query: { vencen: '7' } },
  LOW_STOCK: { path: '/inventario/existencias', query: { bajo: '1' } },
  PURCHASE_OVERDUE: { path: '/inventario/compras', query: { pago: 'vencidas' } },
  PURCHASE_DUE: { path: '/inventario/compras', query: { pago: 'por-pagar' } },
  BATCH_REJECTED: { path: '/recetas/tandas', query: { estado: 'REJECTED' } },
  BATCH_PENDING: { path: '/recetas/tandas', query: { estado: 'PENDING' } },
};

const SEVERITY_ORDER: Record<Alert['severity'], number> = { DANGER: 0, WARNING: 1 };

/**
 * The alerts of the business, for the bell and the start page: lots expired or about to, purchases
 * due, stock below its minimum (inventory) and batches rejected or without an answer (recipes).
 * Each API decides what each user sees.
 */
@Injectable({ providedIn: 'root' })
export class AlertsService {
  private readonly inventory = inject(LotsApi);
  private readonly recipes = inject(BatchesApi);
  private readonly router = inject(Router);

  /**
   * The alerts of both services, the most urgent first. If one does not answer, the other's; if
   * neither answers, null.
   */
  all(): Observable<Alert[] | null> {
    const ask = (alerts: Observable<Alert[]>) =>
      alerts.pipe(catchError(() => of<Alert[] | null>(null)));
    return forkJoin([ask(this.inventory.alerts()), ask(this.recipes.alerts())]).pipe(
      map(([inventory, recipes]) =>
        inventory || recipes
          ? [...(inventory ?? []), ...(recipes ?? [])].sort(
              (a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity],
            )
          : null,
      ),
    );
  }

  /** Opens the list of what the alert is about. */
  go(alert: Alert): void {
    const target = TARGETS[alert.kind];
    void this.router.navigate([target.path], { queryParams: target.query });
  }
}
