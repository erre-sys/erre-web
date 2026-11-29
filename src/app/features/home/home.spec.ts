import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../../core/auth/auth.service';
import { APP_CONFIG } from '../../core/config/app-config';
import { Home } from './home';

describe('Home', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Home],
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
        { provide: AuthService, useValue: { username: signal('Eduardo') } },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('greets the user and shows how many units the inventory has', async () => {
    const fixture = TestBed.createComponent(Home);
    http
      .expectOne(
        (request) =>
          request.url === '/api/v1/inventario/units' && request.params.get('size') === '1',
      )
      .flush({ content: [], page: { size: 1, number: 0, totalElements: 12, totalPages: 12 } });
    await fixture.whenStable();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Hola, Eduardo');
    expect(text).toContain('hay 12 unidades de medida');
  });

  it('shows the message of the API when the call fails', async () => {
    const fixture = TestBed.createComponent(Home);
    http.expectOne('/api/v1/inventario/units?size=1').flush(
      {
        title: 'Acceso denegado',
        status: 403,
        detail: 'No tienes permiso para realizar esta operación.',
      },
      { status: 403, statusText: 'Forbidden' },
    );
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain(
      'No tienes permiso para realizar esta operación.',
    );
  });
});
