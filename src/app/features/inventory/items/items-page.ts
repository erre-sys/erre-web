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
import { Item, ItemCategory, ItemKind, Unit } from '../../../api/generated/inventory';
import { CategoriesApi } from '../../../api/inventory/categories-api';
import { ItemQuery, ItemsApi } from '../../../api/inventory/items-api';
import { UnitsApi } from '../../../api/inventory/units-api';
import { problemMessage } from '../../../api/problem';
import { AuthService } from '../../../core/auth/auth.service';
import { CellDef, Column, DataTable } from '../../../shared/list/data-table';
import { pagedList } from '../../../shared/list/paged-list';
import { DIMENSION_BASE_LABEL, KIND_LABELS, KINDS } from '../labels';
import { ItemForm } from './item-form';
import { YieldsDrawer } from './yields-drawer';

/**
 * Items: everything that is stocked. Paginated list with filters; the ADMIN creates, changes,
 * (in)activates and records yields. Stock and costs come with purchases.
 */
@Component({
  selector: 'erre-items-page',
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
    ItemForm,
    YieldsDrawer,
  ],
  templateUrl: './items-page.html',
})
export class ItemsPage {
  private readonly api = inject(ItemsApi);
  private readonly messages = inject(NzMessageService);
  private readonly auth = inject(AuthService);

  protected readonly canEdit = computed(() => this.auth.hasRole('ADMIN'));
  protected readonly kinds = KINDS;
  protected readonly kindLabels = KIND_LABELS;

  protected readonly list = pagedList(
    (query: ItemQuery) => this.api.list(query),
    { sort: 'name,asc', active: true },
    ['name', 'kind'],
  );

  protected readonly columns = computed<Column<Item>[]>(() => [
    { key: 'name', title: 'Nombre', sortable: true, sortedByDefault: true },
    { key: 'kind', title: 'Tipo', sortable: true },
    { key: 'category', title: 'Categoría', value: (item) => item.category.name },
    { key: 'stockUnit', title: 'Unidad de stock' },
    {
      key: 'minimumStock',
      title: 'Stock mínimo',
      align: 'right',
      value: (item) => `${item.minimumStock} ${DIMENSION_BASE_LABEL[item.dimension]}`,
    },
    {
      key: 'yieldPercent',
      title: 'Rendimiento',
      align: 'right',
      value: (item) => `${item.yieldPercent} %`,
    },
    { key: 'active', title: 'Estado', activeLabels: ['Activo', 'Inactivo'] },
    { key: 'actions', title: 'Acciones', align: 'right' },
  ]);

  protected readonly id = (item: Item) => item.id;
  protected readonly kindLabel = (item: Item) => KIND_LABELS[item.kind];
  protected readonly inactive = (item: Item) => !item.active;

  /** Choices for the filters and the form: active categories and units. */
  protected readonly categories = signal<ItemCategory[]>([]);
  protected readonly units = signal<Unit[]>([]);

  protected text = '';
  protected kind: ItemKind | null = null;
  protected category: string | null = null;
  protected active: boolean | null = true;

  protected readonly formVisible = signal(false);
  protected readonly editing = signal<Item | null>(null);
  protected readonly yieldsOf = signal<Item | null>(null);

  constructor() {
    inject(CategoriesApi)
      .list(true)
      .subscribe({ next: (categories) => this.categories.set(categories) });
    inject(UnitsApi)
      .list({ active: true, size: 100, sort: 'code,asc' })
      .subscribe({ next: (page) => this.units.set(page.content) });
  }

  protected openCreate(): void {
    this.editing.set(null);
    this.formVisible.set(true);
  }

  protected openEdit(item: Item): void {
    this.editing.set(item);
    this.formVisible.set(true);
  }

  protected onSaved(item: Item): void {
    const created = this.editing() === null;
    this.formVisible.set(false);
    this.messages.success(created ? `Insumo «${item.name}» creado.` : 'Cambios guardados.');
    this.list.reload();
  }

  protected toggleActive(item: Item): void {
    this.api.update(item.id, { active: !item.active }).subscribe({
      next: (updated) => {
        this.messages.success(
          updated.active ? `«${updated.name}» está activo.` : `«${updated.name}» está inactivo.`,
        );
        this.list.reload();
      },
      error: (error: unknown) => this.messages.error(problemMessage(error)),
    });
  }
}
