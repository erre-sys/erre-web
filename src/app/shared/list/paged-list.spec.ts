import { Injector, runInInjectionContext } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { Paged, PagedQuery, pagedList } from './paged-list';

interface Query extends PagedQuery {
  active?: boolean;
}

const PAGE: Paged<string> = {
  content: ['a', 'b'],
  page: { size: 20, number: 0, totalElements: 2, totalPages: 1 },
};

function create(fetch: (query: Query) => Observable<Paged<string>>) {
  const list = runInInjectionContext(TestBed.inject(Injector), () =>
    pagedList(fetch, { sort: 'name,asc', active: true }, ['name']),
  );
  TestBed.tick();
  return list;
}

describe('pagedList', () => {
  it('asks for the first page with the initial query and exposes the results', () => {
    const queries: Query[] = [];
    const list = create((query) => {
      queries.push(query);
      return of(PAGE);
    });

    expect(queries).toEqual([{ page: 0, size: 20, sort: 'name,asc', active: true }]);
    expect(list.rows()).toEqual(['a', 'b']);
    expect(list.total()).toBe(2);
    expect(list.pageIndex()).toBe(1);
    expect(list.loading()).toBe(false);
  });

  it('a filter goes back to the first page', () => {
    const list = create(() => of(PAGE));
    list.onTableChange({ pageIndex: 3, pageSize: 50, sort: [], filter: [] });
    TestBed.tick();
    expect(list.query().page).toBe(2);

    list.filter({ active: false });
    TestBed.tick();

    expect(list.query()).toEqual({ page: 0, size: 50, sort: 'name,asc', active: false });
  });

  it('sorts only by the allowed fields, else by the initial sort', () => {
    const list = create(() => of(PAGE));

    list.onTableChange({
      pageIndex: 1,
      pageSize: 20,
      sort: [{ key: 'name', value: 'descend' }],
      filter: [],
    });
    expect(list.query().sort).toBe('name,desc');

    list.onTableChange({
      pageIndex: 1,
      pageSize: 20,
      sort: [{ key: 'other', value: 'ascend' }],
      filter: [],
    });
    expect(list.query().sort).toBe('name,asc');
  });

  it('shows the message of a failed request', () => {
    const list = create(() => throwError(() => new HttpErrorResponse({ status: 0 })));

    expect(list.error()).toBe('No se pudo conectar con el servidor.');
    expect(list.rows()).toEqual([]);
    expect(list.loading()).toBe(false);
  });
});

describe('pagedList and the table', () => {
  it('does not ask again when the table reports the state it already has', () => {
    let calls = 0;
    const list = create(() => {
      calls++;
      return of(PAGE);
    });

    list.onTableChange({ pageIndex: 1, pageSize: 20, sort: [], filter: [] });
    TestBed.tick();

    expect(calls).toBe(1);
  });
});
