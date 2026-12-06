import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzTooltipModule } from 'ng-zorro-antd/tooltip';
import { Item, Lot } from '../../../api/generated/inventory';
import { ItemsApi } from '../../../api/inventory/items-api';
import { LotQuery, LotsApi } from '../../../api/inventory/lots-api';
import { CellDef, Column, DataTable } from '../../../shared/list/data-table';
import { pagedList } from '../../../shared/list/paged-list';
import { today } from '../../../shared/money/money';
import { day } from '../purchases/purchases-page';

/** How soon a lot expires, and the color of its tag. */
export function expiry(lot: Lot, now: string): { label: string; color: string } {
  if (lot.expiryDate < now) {
    return { label: 'Vencido', color: 'red' };
  }
  const days = Math.round((Date.parse(lot.expiryDate) - Date.parse(now)) / 86_400_000);
  if (days === 0) {
    return { label: 'Vence hoy', color: 'volcano' };
  }
  if (days <= 7) {
    return { label: `Vence en ${days} ${days === 1 ? 'día' : 'días'}`, color: 'orange' };
  }
  return { label: `${days} días`, color: 'default' };
}

/** "Within" filters of the list: the lots that expire within these days. */
const WINDOWS = [
  { value: 0, label: 'Vencidos' },
  { value: 7, label: 'Vencen en 7 días' },
  { value: 30, label: 'Vencen en 30 días' },
];

/**
 * Lots with stock left of the items with lots, the one that expires first first: what leaves
 * next. Filtered by item and by how soon they expire.
 */
@Component({
  selector: 'erre-lots-page',
  imports: [
    FormsModule,
    RouterLink,
    NzButtonModule,
    NzIconModule,
    NzInputModule,
    NzSelectModule,
    NzTagModule,
    NzTooltipModule,
    DataTable,
    CellDef,
  ],
  templateUrl: './lots-page.html',
})
export class LotsPage {
  private readonly api = inject(LotsApi);
  private readonly now = today();

  protected readonly items = signal<Item[]>([]);
  protected readonly windows = WINDOWS;
  protected itemFilter: string | null = null;
  protected windowFilter: number | null = null;

  protected readonly list = pagedList((query: LotQuery) => this.api.list(query), { size: 20 }, []);

  protected readonly columns: Column<Lot>[] = [
    { key: 'item', title: 'Ingrediente', value: (lot) => lot.item.name },
    { key: 'code', title: 'Código', value: (lot) => lot.code ?? '—' },
    { key: 'expiryDate', title: 'Vence', value: (lot) => day(lot.expiryDate) },
    { key: 'state', title: 'Estado' },
    {
      key: 'quantity',
      title: 'Queda',
      align: 'right',
      value: (lot) => `${lot.quantity} ${lot.stockUnit}`,
    },
    {
      key: 'received',
      title: 'Entró',
      align: 'right',
      value: (lot) => `${lot.received} ${lot.stockUnit}`,
    },
    { key: 'receivedOn', title: 'Recibido', value: (lot) => day(lot.receivedOn) },
    { key: 'source', title: 'Origen' },
  ];

  protected readonly id = (lot: Lot) => lot.id;
  protected readonly state = (lot: Lot) => expiry(lot, this.now);

  constructor() {
    inject(ItemsApi)
      .list({ size: 100, sort: 'name,asc' })
      .subscribe({
        next: (page) => this.items.set(page.content.filter((item) => item.tracksLots)),
      });
    const within = inject(ActivatedRoute).snapshot.queryParamMap.get('vencen');
    if (within !== null) {
      this.filterWindow(Number(within));
    }
  }

  protected filterWindow(days: number | null): void {
    this.windowFilter = days;
    this.list.filter({ expiringBy: days === null ? undefined : this.plus(days) });
  }

  /** Today plus some days, as the API writes dates; 0 is yesterday: only what already expired. */
  private plus(days: number): string {
    const date = new Date(`${this.now}T12:00:00`);
    date.setDate(date.getDate() + (days === 0 ? -1 : days));
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const dayOf = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${month}-${dayOf}`;
  }
}
