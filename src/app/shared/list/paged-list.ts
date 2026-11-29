import { DestroyRef, Signal, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { NzTableQueryParams } from 'ng-zorro-antd/table';
import {
  Observable,
  Subject,
  catchError,
  debounceTime,
  distinctUntilChanged,
  of,
  switchMap,
  tap,
} from 'rxjs';
import { problemMessage } from '../../api/problem';

/** What every paged query of the API has: page (0-based), size, sort and free text. */
export interface PagedQuery {
  page?: number;
  size?: number;
  /** Field and direction, for example `name,desc`. */
  sort?: string;
  text?: string;
}

/** What every page of the API returns (the shape of Spring Data's PagedModel). */
export interface Paged<T> {
  content: T[];
  page: { size: number; number: number; totalElements: number; totalPages: number };
}

/** A paged list bound to the API: query, results, loading and error state. */
export interface PagedList<T, Q extends PagedQuery> {
  readonly query: Signal<Q>;
  readonly rows: Signal<T[]>;
  readonly total: Signal<number>;
  /** 1-based, as the table shows it. */
  readonly pageIndex: Signal<number>;
  readonly pageSize: Signal<number>;
  readonly loading: Signal<boolean>;
  readonly error: Signal<string>;
  /** Applies filters and goes back to the first page. */
  filter(changes: Partial<Q>): void;
  /** Free text search, applied 300 ms after the user stops typing. */
  search(text: string): void;
  /** Asks the API again with the same query. */
  reload(): void;
  /**
   * Paging and sorting from the table; only the given fields can be sorted. A report that changes
   * nothing (the table sends one when it starts) does not ask the API again.
   */
  onTableChange(params: NzTableQueryParams): void;
}

/**
 * Creates a paged list in an injection context (a component constructor or field). Every change of
 * the query asks the API again; a newer query cancels the older request.
 *
 * @param fetch the list call of the API
 * @param initial the first query; its sort is also the one used when the table clears the sort
 * @param sortable fields the API can sort by
 */
export function pagedList<T, Q extends PagedQuery>(
  fetch: (query: Q) => Observable<Paged<T>>,
  initial: NoInfer<Q>,
  sortable: string[],
): PagedList<T, Q> {
  const destroyRef = inject(DestroyRef);
  const query = signal<Q>({ page: 0, size: 20, ...initial });
  const page = signal<Paged<T> | null>(null);
  const loading = signal(true);
  const error = signal('');
  const texts = new Subject<string>();

  toObservable(query)
    .pipe(
      tap(() => {
        loading.set(true);
        error.set('');
      }),
      switchMap((current) =>
        fetch(current).pipe(
          catchError((failure: unknown) => {
            error.set(problemMessage(failure));
            return of(null);
          }),
        ),
      ),
      takeUntilDestroyed(destroyRef),
    )
    .subscribe((result) => {
      page.set(result);
      loading.set(false);
    });

  const filter = (changes: Partial<Q>) =>
    query.update((current) => ({ ...current, ...changes, page: 0 }));

  texts
    .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(destroyRef))
    .subscribe((text) => filter({ text: text.trim() || undefined } as Partial<Q>));

  return {
    query: query.asReadonly(),
    rows: computed(() => page()?.content ?? []),
    total: computed(() => page()?.page.totalElements ?? 0),
    pageIndex: computed(() => (query().page ?? 0) + 1),
    pageSize: computed(() => query().size ?? 20),
    loading: loading.asReadonly(),
    error: error.asReadonly(),
    filter,
    search: (text) => texts.next(text),
    reload: () => query.update((current) => ({ ...current })),
    onTableChange: (params) => {
      const sorted = params.sort.find((item) => item.value && sortable.includes(item.key));
      const sort = sorted
        ? `${sorted.key},${sorted.value === 'ascend' ? 'asc' : 'desc'}`
        : initial.sort;
      const current = query();
      if (
        current.page === params.pageIndex - 1 &&
        current.size === params.pageSize &&
        current.sort === sort
      ) {
        // The table reports its state when it starts: asking again would repeat the request
        return;
      }
      query.update((current) => ({
        ...current,
        page: params.pageIndex - 1,
        size: params.pageSize,
        sort,
      }));
    },
  };
}
