import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { APP_CONFIG } from '../../core/config/app-config';
import { CategoriesApi } from './categories-api';
import { ItemsApi } from './items-api';

describe('ItemsApi and CategoriesApi', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: APP_CONFIG,
          useValue: {
            auth: { issuer: 'x', clientId: 'y' },
            api: { inventory: '/api/v1/inventario' },
          },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('filters items by category and kind', () => {
    TestBed.inject(ItemsApi).list({ category: 'c1', kind: 'PREPARED', text: '' }).subscribe();

    const request = http.expectOne((r) => r.url === '/api/v1/inventario/items');
    expect(request.request.params.get('category')).toBe('c1');
    expect(request.request.params.get('kind')).toBe('PREPARED');
    expect(request.request.params.has('text')).toBe(false);
    request.flush({ content: [], page: { size: 20, number: 0, totalElements: 0, totalPages: 0 } });
  });

  it('removes the weight per unit with null in the merge patch', () => {
    TestBed.inject(ItemsApi).update('i1', { gramsPerUnit: null }).subscribe();

    const request = http.expectOne('/api/v1/inventario/items/i1');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.headers.get('Content-Type')).toBe('application/merge-patch+json');
    expect(request.request.body).toEqual({ gramsPerUnit: null });
    request.flush({});
  });

  it('records a yield measurement', () => {
    TestBed.inject(ItemsApi)
      .recordYield('i1', { grossQuantity: '1000', usableQuantity: '910' })
      .subscribe();

    const request = http.expectOne('/api/v1/inventario/items/i1/yields');
    expect(request.request.method).toBe('POST');
    request.flush({});
  });

  it('lists only the active categories when asked', () => {
    TestBed.inject(CategoriesApi).list(true).subscribe();

    const request = http.expectOne('/api/v1/inventario/item-categories?active=true');
    request.flush([]);
  });
});
