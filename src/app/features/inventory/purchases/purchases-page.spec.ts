import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNzIcons } from 'ng-zorro-antd/icon';
import { AuthService } from '../../../core/auth/auth.service';
import { APP_CONFIG } from '../../../core/config/app-config';
import { ICONS } from '../../../core/theme/icons';
import { PurchasesPage, day } from './purchases-page';

const SUPPLIER = { id: 's1', legalName: 'Avícola San Pedro S.A.' };

async function render(roles: string[]) {
  await TestBed.configureTestingModule({
    imports: [PurchasesPage],
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter([]),
      provideNzIcons(ICONS),
      {
        provide: APP_CONFIG,
        useValue: { auth: { issuer: 'x', clientId: 'y' }, api: { inventory: '/api' } },
      },
      {
        provide: AuthService,
        useValue: { hasRole: (role: string) => roles.includes(role), roles: signal(roles) },
      },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(PurchasesPage);
  fixture.detectChanges();
  const http = TestBed.inject(HttpTestingController);
  const requests = http.match((r) => r.url === '/api/purchases');
  expect(requests[0]?.request.params.has('sort')).toBe(false);
  requests.forEach((r) =>
    r.flush({
      content: [
        {
          id: 'p1',
          number: 12,
          supplier: SUPPLIER,
          date: '2026-11-28',
          dueDate: '2026-12-13',
          invoiceNumber: '001-002-12345',
          status: 'CONFIRMED',
          lines: 2,
          total: '8.21',
          balance: '5.21',
          paymentStatus: 'PARTIAL',
        },
      ],
      page: { size: 20, number: 0, totalElements: 1, totalPages: 1 },
    }),
  );
  http
    .match((r) => r.url === '/api/suppliers')
    .forEach((r) =>
      r.flush({ content: [], page: { size: 100, number: 0, totalElements: 0, totalPages: 0 } }),
    );
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('PurchasesPage', () => {
  it('lists the purchases with their state, dates and total', async () => {
    const page = await render(['CAJERO']);
    const text = page.textContent ?? '';

    expect(text).toContain('Avícola San Pedro S.A.');
    expect(text).toContain('Confirmada');
    expect(text).toContain('28/11/2026');
    expect(text).toContain('$ 8.21');
    expect(text).toContain('$ 5.21');
    expect(text).toContain('Parcial');
    expect(page.querySelector('[aria-label="Nueva compra"]')).toBeNull();
    expect(page.querySelector('[aria-label="Ver"]')).not.toBeNull();
  });

  it('only the ADMIN creates purchases', async () => {
    const page = await render(['ADMIN']);

    expect(page.querySelector('[aria-label="Nueva compra"]')).not.toBeNull();
  });

  it('reads the dates of the API as in Ecuador', () => {
    expect(day('2026-12-03')).toBe('03/12/2026');
  });
});
