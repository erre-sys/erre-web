import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideNzIcons } from 'ng-zorro-antd/icon';
import { Supplier } from '../../../api/generated/inventory';
import { AuthService } from '../../../core/auth/auth.service';
import { APP_CONFIG } from '../../../core/config/app-config';
import { ICONS } from '../../../core/theme/icons';
import { SuppliersPage } from './suppliers-page';

const SAN_PEDRO: Supplier = {
  id: 's1',
  identificationType: 'RUC',
  identificationNumber: '1790012345001',
  legalName: 'Avícola San Pedro S.A.',
  tradeName: 'Huevos San Pedro',
  contactName: 'María Pérez',
  phone: '+593 99 123 4567',
  email: null,
  address: null,
  creditDays: 15,
  notes: null,
  active: true,
  createdBy: 'eromero',
  createdAt: '2026-11-28T15:00:00Z',
};

const MARKET: Supplier = {
  ...SAN_PEDRO,
  id: 's2',
  identificationType: 'CEDULA',
  identificationNumber: '1712345678',
  legalName: 'Juan Pérez',
  tradeName: null,
  contactName: null,
  phone: null,
  creditDays: 0,
};

async function render(roles: string[]) {
  await TestBed.configureTestingModule({
    imports: [SuppliersPage],
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideNzIcons(ICONS),
      {
        provide: APP_CONFIG,
        useValue: {
          auth: { issuer: 'x', clientId: 'y' },
          api: { inventory: '/api/v1/inventario' },
        },
      },
      {
        provide: AuthService,
        useValue: { hasRole: (role: string) => roles.includes(role), roles: signal(roles) },
      },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(SuppliersPage);
  fixture.detectChanges();
  const http = TestBed.inject(HttpTestingController);
  const requests = http.match((r) => r.url === '/api/v1/inventario/suppliers');
  expect(requests[0]?.request.params.get('active')).toBe('true');
  expect(requests[0]?.request.params.get('sort')).toBe('legalName,asc');
  requests.forEach((r) =>
    r.flush({
      content: [SAN_PEDRO, MARKET],
      page: { size: 20, number: 0, totalElements: 2, totalPages: 1 },
    }),
  );
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture;
}

describe('SuppliersPage', () => {
  it('lists the active suppliers with their identification, contact and credit', async () => {
    const fixture = await render(['CAJERO']);
    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('Avícola San Pedro S.A.');
    expect(text).toContain('1790012345001');
    expect(text).toContain('Cédula');
    expect(text).toContain('+593 99 123 4567');
    expect(text).toContain('15 días');
    expect(text).toContain('Contado');
  });

  it('only the ADMIN creates and changes suppliers', async () => {
    const cashier = await render(['CAJERO']);
    expect(cashier.nativeElement.querySelector('[aria-label="Nuevo proveedor"]')).toBeNull();
    expect(cashier.nativeElement.querySelector('[aria-label="Editar"]')).toBeNull();

    TestBed.resetTestingModule();
    const admin = await render(['ADMIN']);
    expect(admin.nativeElement.querySelector('[aria-label="Nuevo proveedor"]')).not.toBeNull();
    expect(admin.nativeElement.querySelector('[aria-label="Editar"]')).not.toBeNull();
  });
});
