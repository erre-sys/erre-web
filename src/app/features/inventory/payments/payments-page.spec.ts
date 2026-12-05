import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNzIcons } from 'ng-zorro-antd/icon';
import { AuthService } from '../../../core/auth/auth.service';
import { APP_CONFIG } from '../../../core/config/app-config';
import { ICONS } from '../../../core/theme/icons';
import { cents, money } from './payment-form';
import { PaymentsPage } from './payments-page';

const SUPPLIER = { id: 's1', legalName: 'Avícola San Pedro S.A.' };
const EMPTY = { content: [], page: { size: 100, number: 0, totalElements: 0, totalPages: 0 } };

async function render(roles: string[]) {
  await TestBed.configureTestingModule({
    imports: [PaymentsPage],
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
  const fixture = TestBed.createComponent(PaymentsPage);
  fixture.detectChanges();
  const http = TestBed.inject(HttpTestingController);
  http.match((r) => r.url === '/api/suppliers').forEach((r) => r.flush(EMPTY));
  http
    .match((r) => r.url === '/api/payables')
    .forEach((r) =>
      r.flush([
        {
          supplier: SUPPLIER,
          purchases: 2,
          balance: '10.00',
          overdue: '5.00',
          nextDueDate: '2026-11-20',
        },
      ]),
    );
  http
    .match((r) => r.url === '/api/supplier-payments')
    .forEach((r) =>
      r.flush({
        content: [
          {
            id: 'pay1',
            number: 3,
            supplier: SUPPLIER,
            date: '2026-12-04',
            method: 'TRANSFER',
            reference: '000123',
            amount: '3.00',
            status: 'ACTIVE',
            allocations: [{ purchaseId: 'p1', purchaseNumber: 12, amount: '3.00' }],
            createdBy: 'eromero',
            createdAt: '2026-12-04T15:00:00Z',
          },
        ],
        page: { size: 20, number: 0, totalElements: 1, totalPages: 1 },
      }),
    );
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('PaymentsPage', () => {
  it('shows what is owed, what is overdue and the payments', async () => {
    const page = await render(['CAJERO']);
    const text = page.textContent ?? '';

    expect(text).toContain('$ 10.00');
    expect(text).toContain('$ 5.00');
    expect(text).toContain('20/11/2026');
    expect(text).toContain('Transferencia');
    expect(text).toContain('$ 3.00');
    expect(text).toContain('Activo');
    expect(page.querySelector('[aria-label="Nuevo pago"]')).toBeNull();
    expect(page.querySelector('[aria-label="Anular"]')).toBeNull();
  });

  it('only the ADMIN registers and voids payments', async () => {
    const page = await render(['ADMIN']);

    expect(page.querySelector('[aria-label="Nuevo pago"]')).not.toBeNull();
    expect(page.querySelector('[aria-label="Anular"]')).not.toBeNull();
    expect(page.querySelector('[aria-label="Pagar a Avícola San Pedro S.A."]')).not.toBeNull();
  });
});

describe('payment amounts', () => {
  it('adds money in cents', () => {
    expect(cents('5.45')).toBe(545);
    expect(cents('5.4')).toBe(540);
    expect(cents('5')).toBe(500);
    expect(money(cents('0.10') + cents('0.20'))).toBe('0.30');
    expect(money(7)).toBe('0.07');
  });
});
