import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzTooltipModule } from 'ng-zorro-antd/tooltip';
import { Customer } from '../../api/generated/sales';
import { CustomerQuery, CustomersApi } from '../../api/sales/customers-api';
import { CellDef, Column, DataTable } from '../../shared/list/data-table';
import { pagedList } from '../../shared/list/paged-list';
import { CustomerForm } from './customer-form';

/** Customers and what they owe of their fiados. Everyone who sells adds and changes them. */
@Component({
  selector: 'erre-customers-page',
  imports: [
    FormsModule,
    NzInputModule,
    NzSelectModule,
    NzButtonModule,
    NzIconModule,
    NzTooltipModule,
    DataTable,
    CellDef,
    CustomerForm,
  ],
  template: `
    <div class="page-header">
      <div>
        <h1>Clientes</h1>
        <p class="subtitle">Quién compra y cuánto debe de sus fiados.</p>
      </div>
      <button nz-button nzType="primary" aria-label="Nuevo cliente" (click)="openCreate()">
        <nz-icon nzType="plus" />
        <span class="new-label">Nuevo</span>
      </button>
    </div>

    <div class="toolbar">
      <nz-input-wrapper class="search">
        <nz-icon nzInputPrefix nzType="search" />
        <input
          nz-input
          placeholder="Buscar por nombre, teléfono o cédula"
          aria-label="Buscar por nombre, teléfono o cédula"
          [(ngModel)]="text"
          (ngModelChange)="list.search($event)"
        />
      </nz-input-wrapper>
      <nz-select
        class="filter"
        nzPlaceHolder="Deuda"
        nzAllowClear
        aria-label="Deuda"
        [(ngModel)]="withBalance"
        (ngModelChange)="list.filter({ withBalance: $event ?? undefined })"
      >
        <nz-option [nzValue]="true" nzLabel="Con deuda" />
        <nz-option [nzValue]="false" nzLabel="Sin deuda" />
      </nz-select>
      <button nz-button nz-tooltip nzTooltipTitle="Recargar" (click)="list.reload()">
        <nz-icon nzType="reload" />
      </button>
    </div>

    <erre-data-table
      [list]="list"
      [columns]="columns()"
      [trackBy]="id"
      [inactive]="inactive"
      totalLabel="clientes"
      noResult="No hay clientes con esos filtros"
    >
      <ng-template erreCell="name" let-customer>
        <button nz-button nzType="link" class="row-link" (click)="openEdit(customer)">
          {{ customer.name }}
        </button>
      </ng-template>
    </erre-data-table>

    <erre-customer-form
      [visible]="formVisible()"
      [customer]="editing()"
      (saved)="onSaved($event)"
      (closed)="formVisible.set(false)"
    />
  `,
})
export class CustomersPage {
  private readonly api = inject(CustomersApi);
  private readonly messages = inject(NzMessageService);

  protected readonly list = pagedList((query: CustomerQuery) => this.api.list(query), {}, []);

  protected readonly columns = computed<Column<Customer>[]>(() => [
    { key: 'name', title: 'Nombre' },
    { key: 'phone', title: 'Teléfono', value: (customer) => customer.phone ?? '' },
    { key: 'document', title: 'Cédula o RUC', value: (customer) => customer.document ?? '' },
    { key: 'balance', title: 'Debe', align: 'right', value: (customer) => '$ ' + customer.balance },
    { key: 'active', title: 'Estado', activeLabels: ['Activo', 'Inactivo'] },
  ]);

  protected readonly id = (customer: Customer) => customer.id;
  protected readonly inactive = (customer: Customer) => !customer.active;

  protected text = '';
  protected withBalance: boolean | null = null;

  protected readonly formVisible = signal(false);
  protected readonly editing = signal<Customer | null>(null);

  protected openCreate(): void {
    this.editing.set(null);
    this.formVisible.set(true);
  }

  protected openEdit(customer: Customer): void {
    this.editing.set(customer);
    this.formVisible.set(true);
  }

  protected onSaved(customer: Customer): void {
    const created = this.editing() === null;
    this.formVisible.set(false);
    this.messages.success(created ? `Cliente «${customer.name}» creado.` : 'Cambios guardados.');
    this.list.reload();
  }
}
