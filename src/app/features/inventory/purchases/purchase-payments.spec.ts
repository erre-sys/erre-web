import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideNzIcons } from 'ng-zorro-antd/icon';
import { Purchase } from '../../../api/generated/inventory';
import { AuthService } from '../../../core/auth/auth.service';
import { APP_CONFIG } from '../../../core/config/app-config';
import { ICONS } from '../../../core/theme/icons';
import { PurchasePayments } from './purchase-payments';
import { summary } from './purchases-page';

const PURCHASE = {
  id: 'p1',
  number: 15,
  supplier: { id: 's1', legalName: 'Avícola San Pedro S.A.' },
  status: 'CONFIRMED',
  total: '82.20',
  paid: '50.00',
  balance: '32.20',
  paymentStatus: 'PARTIAL',
} as Purchase;

async function render(roles: string[]) {
  await TestBed.configureTestingModule({
    imports: [PurchasePayments],
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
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
  const fixture = TestBed.createComponent(PurchasePayments);
  fixture.componentRef.setInput('purchase', PURCHASE);
  fixture.detectChanges();
  const request = TestBed.inject(HttpTestingController).expectOne(
    (r) => r.url === '/api/supplier-payments' && r.params.get('purchase') === 'p1',
  );
  request.flush({
    content: [
      {
        id: 'a',
        number: 7,
        supplier: PURCHASE.supplier,
        date: '2026-12-03',
        method: 'TRANSFER',
        reference: '000123',
        amount: '70.00',
        status: 'ACTIVE',
        allocations: [
          { purchaseId: 'p1', purchaseNumber: 15, amount: '50.00' },
          { purchaseId: 'p9', purchaseNumber: 16, amount: '20.00' },
        ],
        createdBy: 'eromero',
        createdAt: '2026-12-03T15:00:00Z',
      },
    ],
    page: { size: 100, number: 0, totalElements: 1, totalPages: 1 },
  });
  fixture.detectChanges();
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

describe('PurchasePayments', () => {
  it('shows what each payment paid of this purchase', async () => {
    const page = await render(['CAJERO']);
    const text = page.textContent ?? '';

    expect(text).toContain('03/12/2026');
    expect(text).toContain('Transferencia');
    expect(text).toContain('$ 50.00');
    expect(text).not.toContain('$ 70.00');
    expect(text).not.toContain('Registrar pago');
  });

  it('lets the ADMIN pay what is owed and void a payment', async () => {
    const page = await render(['ADMIN']);

    expect(page.textContent).toContain('Registrar pago');
    expect(page.querySelector('[aria-label="Anular el pago 7"]')).not.toBeNull();
  });
});

describe('summary of what is owed', () => {
  it('adds the balances, what is overdue and the purchases', () => {
    const supplier = { id: 's1', legalName: 'x' };
    expect(
      summary([
        { supplier, purchases: 3, balance: '182.40', overdue: '45.20', nextDueDate: '2026-11-25' },
        { supplier, purchases: 1, balance: '0.10', overdue: '0.00', nextDueDate: '2026-12-18' },
      ]),
    ).toEqual({ balance: '182.50', overdue: '45.20', purchases: 4 });
  });
});
