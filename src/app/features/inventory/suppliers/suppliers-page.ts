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
import { Supplier, SupplierPage } from '../../../api/generated/inventory';
import { SupplierQuery, SuppliersApi } from '../../../api/inventory/suppliers-api';
import { problemMessage } from '../../../api/problem';
import { AuthService } from '../../../core/auth/auth.service';
import { IDENTIFICATION_LABELS } from '../labels';
import { SupplierForm } from './supplier-form';

const PAGE_SIZE = 20;
const SORTABLE = ['legalName', 'tradeName'];

/**
 * Suppliers: who the business buys from. Paginated list with search; the ADMIN creates, changes
 * and (in)activates. The CAJERO only reads; the VENDEDOR does not see this screen.
 */
@Component({
  selector: 'erre-suppliers-page',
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
    SupplierForm,
  ],
  templateUrl: './suppliers-page.html',
})
export class SuppliersPage {
  private readonly api = inject(SuppliersApi);
  private readonly messages = inject(NzMessageService);
  private readonly auth = inject(AuthService);

  protected readonly canEdit = computed(() => this.auth.hasRole('ADMIN'));
  protected readonly identificationLabels = IDENTIFICATION_LABELS;

  protected readonly query = signal<SupplierQuery>({
    page: 0,
    size: PAGE_SIZE,
    sort: 'legalName,asc',
    active: true,
  });
  protected readonly page = signal<SupplierPage | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal('');

  protected text = '';
  protected active: boolean | null = true;

  protected readonly formVisible = signal(false);
  protected readonly editing = signal<Supplier | null>(null);

  private readonly textChanges = new Subject<string>();

  constructor() {
    const destroyRef = inject(DestroyRef);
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
  }

  protected onText(text: string): void {
    this.textChanges.next(text);
  }

  protected filter(changes: Partial<SupplierQuery>): void {
    this.query.update((query) => ({ ...query, ...changes, page: 0 }));
  }

  protected onTableChange(params: NzTableQueryParams): void {
    const sorted = params.sort.find((item) => item.value && SORTABLE.includes(item.key));
    const sort = sorted
      ? `${sorted.key},${sorted.value === 'ascend' ? 'asc' : 'desc'}`
      : 'legalName,asc';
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
    this.reload();
  }

  protected toggleActive(supplier: Supplier): void {
    this.api.update(supplier.id, { active: !supplier.active }).subscribe({
      next: (updated) => {
        this.messages.success(
          updated.active
            ? `«${updated.legalName}» está activo.`
            : `«${updated.legalName}» está inactivo.`,
        );
        this.reload();
      },
      error: (error: unknown) => this.messages.error(problemMessage(error)),
    });
  }
}
