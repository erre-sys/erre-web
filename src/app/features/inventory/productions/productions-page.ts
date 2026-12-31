import { DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Production } from '../../../api/generated/inventory';
import { StockApi } from '../../../api/inventory/stock-api';
import { CellDef, Column, DataTable } from '../../../shared/list/data-table';
import { PagedQuery, pagedList } from '../../../shared/list/paged-list';

/**
 * What was produced, at what cost, and what it used: the batches of the recipes once inventory
 * applies them, and the productions written by hand before recipes existed. Read only: batches are
 * registered in Recetas > Tandas.
 */
@Component({
  selector: 'erre-productions-page',
  imports: [RouterLink, DataTable, CellDef],
  providers: [DatePipe],
  templateUrl: './productions-page.html',
})
export class ProductionsPage {
  private readonly api = inject(StockApi);
  private readonly dates = inject(DatePipe);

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
}
