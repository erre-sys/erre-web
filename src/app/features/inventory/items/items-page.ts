import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzPopconfirmModule } from 'ng-zorro-antd/popconfirm';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzTableModule, NzTableQueryParams } from 'ng-zorro-antd/table';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzTooltipModule } from 'ng-zorro-antd/tooltip';
import { Subject, catchError, debounceTime, distinctUntilChanged, of, switchMap, tap } from 'rxjs';
import { Item, ItemCategory, ItemKind, ItemPage, Unit } from '../../../api/generated/inventory';
import { CategoriesApi } from '../../../api/inventory/categories-api';
import { ItemQuery, ItemsApi } from '../../../api/inventory/items-api';
import { UnitsApi } from '../../../api/inventory/units-api';
import { problemMessage } from '../../../api/problem';
import { AuthService } from '../../../core/auth/auth.service';
import { DIMENSION_BASE_LABEL, KIND_LABELS, KINDS } from '../labels';
import { ItemForm } from './item-form';
import { YieldsDrawer } from './yields-drawer';

const PAGE_SIZE = 20;
const SORTABLE = ['name', 'kind'];

/**
 * Items: everything that is stocked. Paginated list with filters; the ADMIN creates, changes,
 * (in)activates and records yields. Stock and costs come with purchases.
 */
@Component({
  selector: 'erre-items-page',
  imports: [
    FormsModule,
    NzTableModule,
    NzInputModule,
    NzSelectModule,
    NzButtonModule,
    NzIconModule,
    NzTagModule,
    NzPopconfirmModule,
    NzTooltipModule,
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
  protected readonly baseLabel = DIMENSION_BASE_LABEL;

  protected readonly query = signal<ItemQuery>({ page: 0, size: PAGE_SIZE, sort: 'name,asc' });
  protected readonly page = signal<ItemPage | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal('');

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

  private readonly textChanges = new Subject<string>();

  constructor() {
    const destroyRef = inject(DestroyRef);
    this.query.update((query) => ({ ...query, active: true }));
    toObservable(this.query)
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.error.set('');
        }),
        switchMap((query) =>
          this.api.list(query).pipe(
            catchError((error: unknown) => {
              this.error.set(problemMessage(error));
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(destroyRef),
      )
      .subscribe((page) => {
        this.page.set(page);
        this.loading.set(false);
      });
    this.textChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(destroyRef))
      .subscribe((text) => this.filter({ text: text.trim() || undefined }));
    inject(CategoriesApi)
      .list(true)
      .subscribe({ next: (categories) => this.categories.set(categories) });
    inject(UnitsApi)
      .list({ active: true, size: 100, sort: 'code,asc' })
      .subscribe({ next: (page) => this.units.set(page.content) });
  }

  protected onText(text: string): void {
    this.textChanges.next(text);
  }

  protected filter(changes: Partial<ItemQuery>): void {
    this.query.update((query) => ({ ...query, ...changes, page: 0 }));
  }

  protected onTableChange(params: NzTableQueryParams): void {
    const sorted = params.sort.find((item) => item.value && SORTABLE.includes(item.key));
    const sort = sorted
      ? `${sorted.key},${sorted.value === 'ascend' ? 'asc' : 'desc'}`
      : 'name,asc';
    this.query.update((query) => ({
      ...query,
      page: params.pageIndex - 1,
      size: params.pageSize,
      sort,
    }));
  }

  protected reload(): void {
    this.query.update((query) => ({ ...query }));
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
    this.reload();
  }

  protected toggleActive(item: Item): void {
    this.api.update(item.id, { active: !item.active }).subscribe({
      next: (updated) => {
        this.messages.success(
          updated.active ? `«${updated.name}» está activo.` : `«${updated.name}» está inactivo.`,
        );
        this.reload();
      },
      error: (error: unknown) => this.messages.error(problemMessage(error)),
    });
  }
}
