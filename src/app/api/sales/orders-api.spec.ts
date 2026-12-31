import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { APP_CONFIG } from '../../core/config/app-config';
import { OrdersApi } from './orders-api';

describe('OrdersApi', () => {
  let api: OrdersApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: APP_CONFIG, useValue: { auth: {}, api: { sales: '/api/v1/ventas' } } },
      ],
    });
    api = TestBed.inject(OrdersApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lists by status without sort nor text, which the API does not take', () => {
    api.list({ page: 0, size: 20, sort: 'x', text: 'y', status: 'OPEN' }).subscribe();

    const request = http.expectOne((r) => r.url === '/api/v1/ventas/orders');
    expect(request.request.params.keys().sort()).toEqual(['page', 'size', 'status']);
    request.flush({ content: [], page: { size: 20, number: 0, totalElements: 0, totalPages: 0 } });
  });

  it('pays, delivers and cancels with POST to their own paths', () => {
    api.pay('o1', { method: 'CASH', amount: '5', received: '10', reference: null }).subscribe();
    api.deliver('o1').subscribe();
    api.cancel('o1', { reason: 'No vino' }).subscribe();

    for (const path of ['payments', 'deliver', 'cancel']) {
      const request = http.expectOne(`/api/v1/ventas/orders/o1/${path}`);
      expect(request.request.method).toBe('POST');
      request.flush({});
    }
  });
});
