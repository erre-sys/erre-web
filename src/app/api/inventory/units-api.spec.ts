import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { APP_CONFIG } from '../../core/config/app-config';
import { UnitsApi } from './units-api';

describe('UnitsApi', () => {
  let api: UnitsApi;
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
    api = TestBed.inject(UnitsApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('sends only the filters that have a value', () => {
    api.list({ page: 0, size: 20, sort: 'name,desc', text: '', dimension: 'MASS' }).subscribe();

    const request = http.expectOne((r) => r.url === '/api/v1/inventario/units');
    expect(request.request.params.keys().sort()).toEqual(['dimension', 'page', 'size', 'sort']);
    expect(request.request.params.get('sort')).toBe('name,desc');
    request.flush({ content: [], page: { size: 20, number: 0, totalElements: 0, totalPages: 0 } });
  });

  it('creates with POST', () => {
    api
      .create({ code: 'saco50', name: 'Saco', dimension: 'MASS', baseFactor: '50000' })
      .subscribe();

    const request = http.expectOne('/api/v1/inventario/units');
    expect(request.request.method).toBe('POST');
    request.flush({});
  });

  it('changes with a JSON Merge Patch', () => {
    api.update('kg', { active: false }).subscribe();

    const request = http.expectOne('/api/v1/inventario/units/kg');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.headers.get('Content-Type')).toBe('application/merge-patch+json');
    expect(request.request.body).toEqual({ active: false });
    request.flush({});
  });
});
