import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzTooltipModule } from 'ng-zorro-antd/tooltip';
import { Production } from '../../../api/generated/inventory';
import { StockApi } from '../../../api/inventory/stock-api';
import { AuthService } from '../../../core/auth/auth.service';
import { CellDef, Column, DataTable } from '../../../shared/list/data-table';
import { PagedQuery, pagedList } from '../../../shared/list/paged-list';
import { ProductionForm } from './production-form';

/**
 * Batches of PREPARED items: what was produced, at what cost, and what it used. Until the recipes
 * service exists, the consumptions are written by hand.
 */
@Component({
  selector: 'erre-productions-page',
  imports: [NzButtonModule, NzIconModule, NzTooltipModule, DataTable, CellDef, ProductionForm],
  providers: [DatePipe],
  templateUrl: './productions-page.html',
})
export class ProductionsPage {
  private readonly api = inject(StockApi);
  private readonly auth = inject(AuthService);
  private readonly messages = inject(NzMessageService);
  private readonly dates = inject(DatePipe);

  protected readonly canProduce = computed(() => this.auth.hasRole('ADMIN'));
  protected readonly formVisible = signal(false);

  protected readonly list = pagedList(
    (query: PagedQuery) => this.api.productions({ page: query.page, size: query.size }),
    { size: 20 },
    [],
  );

  protected readonly columns: Column<Production>[] = [
    { key: 'number', title: 'Nº' },
    {
      key: 'createdAt',
      title: 'Fecha',
      value: (production) => this.dates.transform(production.createdAt, 'dd/MM/yyyy HH:mm'),
    },
    { key: 'item', title: 'Preparación', value: (production) => production.item.name },
    {
      key: 'quantity',
      title: 'Producido',
      align: 'right',
      value: (production) => `${production.quantity} ${production.stockUnit}`,
    },
    {
      key: 'portions',
      title: 'Pax',
      align: 'right',
      value: (production) => (production.portions == null ? '—' : String(production.portions)),
    },
    { key: 'cost', title: 'Costo', align: 'right', value: (production) => `$ ${production.cost}` },
    {
      key: 'unitCost',
      title: 'Costo unitario',
      align: 'right',
      value: (production) => `$ ${production.unitCost} / ${production.stockUnit}`,
    },
    { key: 'consumptions', title: 'Consumos' },
    { key: 'createdBy', title: 'Por' },
  ];

  protected readonly id = (production: Production) => production.id;
  protected readonly used = (production: Production) =>
    production.consumptions
      .map(
        (consumption) =>
          `${consumption.item.name} ${consumption.quantity} ${consumption.stockUnit}`,
      )
      .join(' · ');

  protected onProduced(production: Production): void {
    this.formVisible.set(false);
    this.messages.success(
      `Producción ${production.number}: ${production.quantity} ${production.stockUnit} de «${production.item.name}».`,
    );
    this.list.reload();
  }
}
