import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzTooltipModule } from 'ng-zorro-antd/tooltip';
import { PurchaseStatus, PurchaseSummary, Supplier } from '../../../api/generated/inventory';
import { PurchaseQuery, PurchasesApi } from '../../../api/inventory/purchases-api';
import { SuppliersApi } from '../../../api/inventory/suppliers-api';
import { AuthService } from '../../../core/auth/auth.service';
import { CellDef, Column, DataTable } from '../../../shared/list/data-table';
import { pagedList } from '../../../shared/list/paged-list';
import { PURCHASE_STATUS } from '../labels';

/**
 * Purchases, newest first, filtered by state, supplier and dates. A draft opens to be edited and
 * confirmed; a confirmed or voided purchase opens to be read.
 */
@Component({
  selector: 'erre-purchases-page',
  imports: [
    FormsModule,
    RouterLink,
    NzInputModule,
    NzSelectModule,
    NzButtonModule,
    NzIconModule,
    NzTagModule,
    NzTooltipModule,
    DataTable,
    CellDef,
  ],
  templateUrl: './purchases-page.html',
})
export class PurchasesPage {
  private readonly api = inject(PurchasesApi);
  private readonly auth = inject(AuthService);

  protected readonly canCreate = computed(() => this.auth.hasRole('ADMIN'));
  protected readonly statuses = Object.keys(PURCHASE_STATUS) as PurchaseStatus[];
  protected readonly suppliers = signal<Supplier[]>([]);

  protected readonly list = pagedList(
    (query: PurchaseQuery) => this.api.list(query),
    { size: 20 },
    [],
  );

  protected readonly columns: Column<PurchaseSummary>[] = [
    { key: 'number', title: 'Nº' },
    { key: 'date', title: 'Fecha', value: (purchase) => day(purchase.date) },
    { key: 'supplier', title: 'Proveedor', value: (purchase) => purchase.supplier.legalName },
    { key: 'invoiceNumber', title: 'Factura' },
    { key: 'status', title: 'Estado' },
    { key: 'dueDate', title: 'Vence', value: (purchase) => day(purchase.dueDate) },
    { key: 'lines', title: 'Líneas', align: 'right' },
    { key: 'total', title: 'Total', align: 'right', value: (purchase) => `$ ${purchase.total}` },
    { key: 'actions', title: 'Acciones', align: 'right' },
  ];

  protected readonly id = (purchase: PurchaseSummary) => purchase.id;
  protected readonly inactive = (purchase: PurchaseSummary) => purchase.status === 'VOIDED';
  protected readonly status = (purchase: PurchaseSummary) => PURCHASE_STATUS[purchase.status];
  protected readonly statusLabel = (status: PurchaseStatus) => PURCHASE_STATUS[status].label;

  protected statusFilter: PurchaseStatus | null = null;
  protected supplierFilter: string | null = null;
  protected from = '';
  protected to = '';

  constructor() {
    inject(SuppliersApi)
      .list({ size: 100, sort: 'legalName,asc' })
      .subscribe({ next: (page) => this.suppliers.set(page.content) });
  }
}

/** A date of the API (yyyy-MM-dd) as it reads in Ecuador: 28/11/2026. */
export function day(value: string): string {
  const [year, month, date] = value.split('-');
  return `${date}/${month}/${year}`;
}
