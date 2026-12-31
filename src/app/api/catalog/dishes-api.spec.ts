import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { APP_CONFIG } from '../../core/config/app-config';
import { DishesApi } from './dishes-api';

describe('DishesApi', () => {
  let api: DishesApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: APP_CONFIG, useValue: { auth: {}, api: { catalog: '/api/v1/catalogo' } } },
      ],
    });
    api = TestBed.inject(DishesApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('searches by name with q and leaves out the sort and the empty filters', () => {
    api.list({ page: 0, size: 20, sort: 'name,asc', text: 'lasaña', available: true }).subscribe();

    const request = http.expectOne((r) => r.url === '/api/v1/catalogo/dishes');
    expect(request.request.params.keys().sort()).toEqual(['available', 'page', 'q', 'size']);
    expect(request.request.params.get('q')).toBe('lasaña');
    request.flush({ content: [], page: { size: 20, number: 0, totalElements: 0, totalPages: 0 } });
  });

  it('changes the price with PUT, apart from the rest of the dish', () => {
    api.changePrice('d1', { price: '4.75', vatRate: 15 }).subscribe();

    const request = http.expectOne('/api/v1/catalogo/dishes/d1/price');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ price: '4.75', vatRate: 15 });
    request.flush({});
  });
});
