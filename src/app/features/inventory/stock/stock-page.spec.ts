import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNzIcons } from 'ng-zorro-antd/icon';
import { StockEntry } from '../../../api/generated/inventory';
import { AuthService } from '../../../core/auth/auth.service';
import { APP_CONFIG } from '../../../core/config/app-config';
import { ICONS } from '../../../core/theme/icons';
import { StockPage } from './stock-page';

const EGG: StockEntry = {
  item: { id: 'i1', name: 'Huevo' },
  kind: 'PURCHASED',
  category: 'Lácteos',
  stockUnit: 'unit',
  dimension: 'COUNT',
  quantity: '43',
  minimumStock: '60',
  low: true,
  averageCost: '0.1211',
  averageCostWithVat: '0.1211',
  lastCost: '0.1211',
  lastCostWithVat: '0.1211',
  active: true,
};

async function render(roles: string[]) {
  await TestBed.configureTestingModule({
    imports: [StockPage],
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
  const fixture = TestBed.createComponent(StockPage);
  fixture.detectChanges();
  const http = TestBed.inject(HttpTestingController);
  const requests = http.match((r) => r.url === '/api/stock');
  expect(requests[0]?.request.params.get('active')).toBe('true');
  requests.forEach((r) =>
    r.flush({ content: [EGG], page: { size: 20, number: 0, totalElements: 1, totalPages: 1 } }),
  );
  http.match((r) => r.url.endsWith('/item-categories')).forEach((r) => r.flush([]));
  http
    .match((r) => r.url.endsWith('/units'))
    .forEach((r) =>
      r.flush({ content: [], page: { size: 100, number: 0, totalElements: 0, totalPages: 0 } }),
    );
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('StockPage', () => {
  it('shows the stock, the low mark and the average costs', async () => {
    const page = await render(['VENDEDOR']);
    const text = page.textContent ?? '';

    expect(text).toContain('Huevo');
    expect(text).toContain('Bajo');
    expect(text).toContain('$ 0.1211 / unit');
    expect(page.querySelector('[aria-label="Movimientos"]')).not.toBeNull();
    expect(page.querySelector('[aria-label="Salida o merma"]')).toBeNull();
  });

  it('the CAJERO takes stock out and only the ADMIN adjusts', async () => {
    const cashier = await render(['CAJERO']);
    expect(cashier.querySelector('[aria-label="Salida o merma"]')).not.toBeNull();
    expect(cashier.querySelector('[aria-label="Ajustar a un conteo"]')).toBeNull();

    TestBed.resetTestingModule();
    const admin = await render(['ADMIN']);
    expect(admin.querySelector('[aria-label="Ajustar a un conteo"]')).not.toBeNull();
  });
});
