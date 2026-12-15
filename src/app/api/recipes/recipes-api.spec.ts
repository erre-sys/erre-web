import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { APP_CONFIG } from '../../core/config/app-config';
import { RecipeLookupsApi } from './recipe-lookups-api';
import { RecipesApi } from './recipes-api';

describe('RecipesApi and RecipeLookupsApi', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: APP_CONFIG,
          useValue: { auth: { issuer: 'x', clientId: 'y' }, api: { recipes: '/api/v1/recetas' } },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('filters recipes without sending the sort the API does not take', () => {
    TestBed.inject(RecipesApi).list({ sort: 'name,asc', mode: 'BATCH', text: '' }).subscribe();

    const request = http.expectOne((r) => r.url === '/api/v1/recetas/recipes');
    expect(request.request.params.get('mode')).toBe('BATCH');
    expect(request.request.params.has('sort')).toBe(false);
    expect(request.request.params.has('text')).toBe(false);
    request.flush({ content: [], page: { size: 20, number: 0, totalElements: 0, totalPages: 0 } });
  });

  it('asks for a version only when one is given', () => {
    const api = TestBed.inject(RecipesApi);
    api.get('r1').subscribe();
    api.cost('r1', 2).subscribe();

    const current = http.expectOne((r) => r.url === '/api/v1/recetas/recipes/r1');
    expect(current.request.params.has('version')).toBe(false);
    current.flush({});
    const cost = http.expectOne((r) => r.url === '/api/v1/recetas/recipes/r1/cost');
    expect(cost.request.params.get('version')).toBe('2');
    cost.flush({});
  });

  it('saves a new formula as a version', () => {
    const formula = {
      yield: { quantity: '1', unit: 'kg' },
      portionSize: { quantity: '100', unit: 'g' },
      minutes: 10,
      lines: [{ itemId: 'i1', quantity: '600', unit: 'g' }],
    };
    TestBed.inject(RecipesApi).newVersion('r1', formula).subscribe();

    const request = http.expectOne('/api/v1/recetas/recipes/r1/versions');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(formula);
    request.flush({});
  });

  it('searches active ingredients of a kind, a few at a time', () => {
    let names: string[] = [];
    TestBed.inject(RecipeLookupsApi)
      .ingredients('rag', 'PREPARED')
      .subscribe((items) => (names = items.map((item) => item.name)));

    const request = http.expectOne((r) => r.url === '/api/v1/recetas/ingredients');
    expect(request.request.params.get('text')).toBe('rag');
    expect(request.request.params.get('kind')).toBe('PREPARED');
    expect(request.request.params.get('active')).toBe('true');
    expect(request.request.params.get('size')).toBe('20');
    request.flush({ content: [{ itemId: 'i1', name: 'Ragú' }], page: {} });
    expect(names).toEqual(['Ragú']);
  });
});
