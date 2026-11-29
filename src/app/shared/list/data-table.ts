import {
  Component,
  Directive,
  TemplateRef,
  computed,
  contentChildren,
  inject,
  input,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { NzTableModule } from 'ng-zorro-antd/table';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { PagedList, PagedQuery } from './paged-list';

/** A column of a data table. */
export interface Column<T> {
  /** Field of the row, and the sort field of the API when `sortable`. */
  key: string;
  title: string;
  sortable?: boolean;
  /** The column the list starts sorted by. */
  sortedByDefault?: boolean;
  align?: 'left' | 'right' | 'center';
  /** Text of the cell; the field of the row when omitted. Ignored when a template is given. */
  value?: (row: T) => string | number | null | undefined;
  /** An active/inactive tag, with the words to show (`['Activa', 'Inactiva']`). */
  activeLabels?: [string, string];
  /** Whether to show the column; all are shown when omitted. */
  visible?: boolean;
}

/** Context of a cell template: the row, as `let-row`. */
export interface CellContext<T> {
  $implicit: T;
}

/**
 * Custom cell of a data table: `<ng-template erreCell="actions" let-row>...</ng-template>`. The
 * value is the key of its column.
 */
@Directive({ selector: 'ng-template[erreCell]' })
export class CellDef<T> {
  readonly erreCell = input.required<string>();
  readonly template = inject<TemplateRef<CellContext<T>>>(TemplateRef);
}

/**
 * Paged table of a list of the API: columns, server-side paging and sorting, loading, empty and
 * error states. On a narrow screen the table scrolls sideways and the actions stay at the right. A cell shows its field unless the column has a value function, an active tag or a
 * template ({@link CellDef}).
 */
@Component({
  selector: 'erre-data-table',
  imports: [NgTemplateOutlet, NzTableModule, NzTagModule],
  styles: `
    /* One line per cell: on a narrow screen the table scrolls sideways instead of squeezing. */
    :host ::ng-deep .ant-table-thead > tr > th,
    :host ::ng-deep .ant-table-tbody > tr > td {
      white-space: nowrap;
    }
  `,
  template: `
    @if (list().error()) {
      <p class="error" role="alert">{{ list().error() }}</p>
    }
    <nz-table
      nzShowSizeChanger
      [nzData]="list().rows()"
      [nzFrontPagination]="false"
      [nzLoading]="list().loading()"
      [nzTotal]="list().total()"
      [nzPageIndex]="list().pageIndex()"
      [nzPageSize]="list().pageSize()"
      [nzPageSizeOptions]="[10, 20, 50, 100]"
      [nzShowTotal]="totalTemplate"
      [nzScroll]="{ x: 'max-content' }"
      [nzNoResult]="noResult()"
      (nzQueryParams)="list().onTableChange($event)"
    >
      <thead>
        <tr>
          @for (column of shown(); track column.key) {
            <th
              [nzColumnKey]="column.key"
              [nzShowSort]="!!column.sortable"
              [nzSortFn]="!!column.sortable"
              [nzSortOrder]="column.sortedByDefault ? 'ascend' : null"
              [nzAlign]="column.align ?? null"
              [nzRight]="column.key === 'actions'"
            >
              {{ column.title }}
            </th>
          }
        </tr>
      </thead>
      <tbody>
        @for (row of list().rows(); track trackBy()(row)) {
          <tr [class.inactive]="inactive()(row)">
            @for (column of shown(); track column.key) {
              <td
                [nzAlign]="column.align ?? null"
                [nzRight]="column.key === 'actions'"
                [class.actions]="column.key === 'actions'"
              >
                @if (templates()[column.key]; as template) {
                  <ng-container
                    [ngTemplateOutlet]="template"
                    [ngTemplateOutletContext]="{ $implicit: row }"
                  />
                } @else if (column.activeLabels) {
                  @if (field(row, column.key)) {
                    <nz-tag nzColor="green">{{ column.activeLabels[0] }}</nz-tag>
                  } @else {
                    <nz-tag>{{ column.activeLabels[1] }}</nz-tag>
                  }
                } @else {
                  {{ text(row, column) }}
                }
              </td>
            }
          </tr>
        }
      </tbody>
    </nz-table>
    <ng-template #totalTemplate let-total>{{ total }} {{ totalLabel() }}</ng-template>
  `,
})
export class DataTable<T, Q extends PagedQuery> {
  readonly list = input.required<PagedList<T, Q>>();
  readonly columns = input.required<Column<T>[]>();
  /** How the total reads: «12 unidades». */
  readonly totalLabel = input.required<string>();
  readonly noResult = input('No hay resultados con esos filtros');
  /** Identity of a row, to keep it when the page reloads. */
  readonly trackBy = input.required<(row: T) => unknown>();
  /** Rows shown greyed out. */
  readonly inactive = input<(row: T) => boolean>(() => false);

  private readonly cells = contentChildren(CellDef);

  protected readonly shown = computed(() =>
    this.columns().filter((column) => column.visible !== false),
  );

  protected readonly templates = computed(() => {
    const byKey: Record<string, TemplateRef<CellContext<T>>> = {};
    for (const cell of this.cells()) {
      byKey[cell.erreCell()] = cell.template as TemplateRef<CellContext<T>>;
    }
    return byKey;
  });

  protected field(row: T, key: string): unknown {
    return (row as Record<string, unknown>)[key];
  }

  protected text(row: T, column: Column<T>): string | number {
    const value = column.value ? column.value(row) : this.field(row, column.key);
    return value === null || value === undefined || value === '' ? '—' : (value as string);
  }
}
