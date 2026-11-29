import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzPopconfirmModule } from 'ng-zorro-antd/popconfirm';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzTooltipModule } from 'ng-zorro-antd/tooltip';
import { Supplier } from '../../../api/generated/inventory';
import { SupplierQuery, SuppliersApi } from '../../../api/inventory/suppliers-api';
import { problemMessage } from '../../../api/problem';
import { AuthService } from '../../../core/auth/auth.service';
import { CellDef, Column, DataTable } from '../../../shared/list/data-table';
import { pagedList } from '../../../shared/list/paged-list';
import { IDENTIFICATION_LABELS } from '../labels';
import { SupplierForm } from './supplier-form';

/**
 * Suppliers: who the business buys from. Paginated list with search; the ADMIN creates, changes
 * and (in)activates. The CAJERO only reads; the VENDEDOR does not see this screen.
 */
@Component({
  selector: 'erre-suppliers-page',
  imports: [
    FormsModule,
    NzInputModule,
    NzSelectModule,
    NzButtonModule,
    NzIconModule,
    NzTagModule,
    NzPopconfirmModule,
    NzTooltipModule,
    DataTable,
    CellDef,
    SupplierForm,
  ],
  templateUrl: './suppliers-page.html',
})
export class SuppliersPage {
  private readonly api = inject(SuppliersApi);
  private readonly messages = inject(NzMessageService);
  private readonly auth = inject(AuthService);

  protected readonly canEdit = computed(() => this.auth.hasRole('ADMIN'));

  protected readonly list = pagedList(
    (query: SupplierQuery) => this.api.list(query),
    { sort: 'legalName,asc', active: true },
    ['legalName', 'tradeName'],
  );

  protected readonly columns = computed<Column<Supplier>[]>(() => [
    { key: 'legalName', title: 'Razón social', sortable: true, sortedByDefault: true },
    { key: 'tradeName', title: 'Nombre comercial', sortable: true },
    { key: 'identificationNumber', title: 'Identificación' },
    { key: 'contact', title: 'Contacto' },
    {
      key: 'creditDays',
      title: 'Crédito',
      align: 'right',
      value: (supplier) => (supplier.creditDays === 0 ? 'Contado' : `${supplier.creditDays} días`),
    },
    { key: 'active', title: 'Estado', activeLabels: ['Activo', 'Inactivo'] },
    { key: 'actions', title: 'Acciones', align: 'right', visible: this.canEdit() },
  ]);

  protected readonly id = (supplier: Supplier) => supplier.id;
  protected readonly identificationLabel = (supplier: Supplier) =>
    IDENTIFICATION_LABELS[supplier.identificationType];
  protected readonly inactive = (supplier: Supplier) => !supplier.active;

  protected text = '';
  protected active: boolean | null = true;

  protected readonly formVisible = signal(false);
  protected readonly editing = signal<Supplier | null>(null);

  protected openCreate(): void {
    this.editing.set(null);
    this.formVisible.set(true);
  }

  protected openEdit(supplier: Supplier): void {
    this.editing.set(supplier);
    this.formVisible.set(true);
  }

  protected onSaved(supplier: Supplier): void {
    const created = this.editing() === null;
    this.formVisible.set(false);
    this.messages.success(
      created ? `Proveedor «${supplier.legalName}» creado.` : 'Cambios guardados.',
    );
    this.list.reload();
  }

  protected toggleActive(supplier: Supplier): void {
    this.api.update(supplier.id, { active: !supplier.active }).subscribe({
      next: (updated) => {
        this.messages.success(
          updated.active
            ? `«${updated.legalName}» está activo.`
            : `«${updated.legalName}» está inactivo.`,
        );
        this.list.reload();
      },
      error: (error: unknown) => this.messages.error(problemMessage(error)),
    });
  }
}
