import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzTooltipModule } from 'ng-zorro-antd/tooltip';
import { ItemCategory, StockEntry, Unit } from '../../../api/generated/inventory';
import { CategoriesApi } from '../../../api/inventory/categories-api';
import { StockApi, StockQuery } from '../../../api/inventory/stock-api';
import { UnitsApi } from '../../../api/inventory/units-api';
import { AuthService } from '../../../core/auth/auth.service';
import { CellDef, Column, DataTable } from '../../../shared/list/data-table';
import { pagedList } from '../../../shared/list/paged-list';
import { KardexDrawer } from './kardex-drawer';
import { StockMoveForm, StockMoveKind } from './stock-move-form';

/**
 * Stock and costs of every item, with the items below their minimum marked. From a row: the
 * kardex, an exit (consumption or waste) and an adjustment to a physical count.
 */
@Component({
  selector: 'erre-stock-page',
  imports: [
    FormsModule,
    NzInputModule,
    NzSelectModule,
    NzButtonModule,
    NzIconModule,
    NzTagModule,
    NzTooltipModule,
    DataTable,
    CellDef,
    KardexDrawer,
    StockMoveForm,
  ],
  templateUrl: './stock-page.html',
})
export class StockPage {
  private readonly api = inject(StockApi);
  private readonly auth = inject(AuthService);

  /** Who may take stock out (consumption, waste) and who may adjust it. */
  protected readonly canOutput = computed(
    () => this.auth.hasRole('ADMIN') || this.auth.hasRole('CAJERO'),
  );
  protected readonly canAdjust = computed(() => this.auth.hasRole('ADMIN'));

  protected readonly categories = signal<ItemCategory[]>([]);
  protected readonly units = signal<Unit[]>([]);

  protected readonly list = pagedList(
    (query: StockQuery) => this.api.list(query),
    { size: 20, active: true },
    [],
  );

  protected readonly columns: Column<StockEntry>[] = [
    { key: 'item', title: 'Ingrediente', value: (entry) => entry.item.name },
    { key: 'category', title: 'Categoría' },
    { key: 'quantity', title: 'Hay', align: 'right' },
    {
      key: 'minimumStock',
      title: 'Mínimo',
      align: 'right',
      value: (entry) => `${entry.minimumStock} ${entry.stockUnit}`,
    },
    {
      key: 'averageCost',
      title: 'Costo promedio',
      align: 'right',
      value: (entry) => `$ ${entry.averageCost} / ${entry.stockUnit}`,
    },
    {
      key: 'averageCostWithVat',
      title: 'Con IVA',
      align: 'right',
      value: (entry) => `$ ${entry.averageCostWithVat}`,
    },
    {
      key: 'lastCost',
      title: 'Última compra',
      align: 'right',
      value: (entry) => (entry.lastCost ? `$ ${entry.lastCost}` : null),
    },
    { key: 'actions', title: 'Acciones', align: 'right' },
  ];

  protected readonly id = (entry: StockEntry) => entry.item.id;
  protected readonly inactive = (entry: StockEntry) => !entry.active;

  protected text = '';
  protected category: string | null = null;
  protected low: boolean | null = null;

  protected readonly kardexOf = signal<StockEntry | null>(null);
  protected readonly moving = signal<{ entry: StockEntry; kind: StockMoveKind } | null>(null);

  constructor() {
    inject(CategoriesApi)
      .list(true)
      .subscribe({ next: (categories) => this.categories.set(categories) });
    inject(UnitsApi)
      .list({ active: true, size: 100, sort: 'code,asc' })
      .subscribe({ next: (page) => this.units.set(page.content) });
    // From the bell: only the items below their minimum
    if (inject(ActivatedRoute).snapshot.queryParamMap.get('bajo') !== null) {
      this.low = true;
      this.list.filter({ low: true });
    }
  }

  protected move(entry: StockEntry, kind: StockMoveKind): void {
    this.moving.set({ entry, kind });
  }

  protected onMoved(): void {
    this.moving.set(null);
    this.list.reload();
  }
}
