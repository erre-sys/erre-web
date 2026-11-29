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
import { Dimension, Unit, UnitPage } from '../../../api/generated/inventory';
import { UnitQuery, UnitsApi } from '../../../api/inventory/units-api';
import { problemMessage } from '../../../api/problem';
import { AuthService } from '../../../core/auth/auth.service';
import { DIMENSION_BASE_LABEL, DIMENSION_LABELS, DIMENSIONS } from '../labels';
import { UnitForm } from './unit-form';

const PAGE_SIZE = 20;
const SORTABLE = ['code', 'name', 'dimension'];

/**
 * Units of measure: paginated list with filters; the ADMIN creates, renames and (in)activates.
 * The API checks the permissions again; hiding the buttons is only for the user.
 */
@Component({
  selector: 'erre-units-page',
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
    UnitForm,
  ],
  templateUrl: './units-page.html',
  styleUrl: './units-page.scss',
})
export class UnitsPage {
  private readonly api = inject(UnitsApi);
  private readonly messages = inject(NzMessageService);
  private readonly auth = inject(AuthService);

  protected readonly canEdit = computed(() => this.auth.hasRole('ADMIN'));
  protected readonly labels = DIMENSION_LABELS;
  protected readonly base = DIMENSION_BASE_LABEL;
  protected readonly dimensions = DIMENSIONS;

  protected readonly query = signal<UnitQuery>({ page: 0, size: PAGE_SIZE, sort: 'code,asc' });
  protected readonly page = signal<UnitPage | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal('');

  /** Filters bound to the toolbar. */
  protected text = '';
  protected dimension: Dimension | null = null;
  protected active: boolean | null = null;

  protected readonly formVisible = signal(false);
  protected readonly editing = signal<Unit | null>(null);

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

  /** Applies a filter and goes back to the first page. */
  protected filter(changes: Partial<UnitQuery>): void {
    this.query.update((query) => ({ ...query, ...changes, page: 0 }));
  }

  /** Paging and sorting from the table (pages are 1-based there, 0-based in the API). */
  protected onTableChange(params: NzTableQueryParams): void {
    const sorted = params.sort.find((item) => item.value && SORTABLE.includes(item.key));
    const sort = sorted
      ? `${sorted.key},${sorted.value === 'ascend' ? 'asc' : 'desc'}`
      : 'code,asc';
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

  protected openEdit(unit: Unit): void {
    this.editing.set(unit);
    this.formVisible.set(true);
  }

  protected onSaved(unit: Unit): void {
    const created = this.editing() === null;
    this.formVisible.set(false);
    this.messages.success(created ? `Unidad «${unit.code}» creada.` : 'Cambios guardados.');
    this.reload();
  }

  protected toggleActive(unit: Unit): void {
    this.api.update(unit.code, { active: !unit.active }).subscribe({
      next: (updated) => {
        this.messages.success(
          updated.active ? `«${unit.name}» está activa.` : `«${unit.name}» está inactiva.`,
        );
        this.reload();
      },
      error: (error: unknown) => this.messages.error(problemMessage(error)),
    });
  }
}
