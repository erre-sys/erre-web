import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideNzIcons } from 'ng-zorro-antd/icon';
import { Unit } from '../../../api/generated/inventory';
import { AuthService } from '../../../core/auth/auth.service';
import { APP_CONFIG } from '../../../core/config/app-config';
import { ICONS } from '../../../core/theme/icons';
import { UnitsPage } from './units-page';

const KG: Unit = {
  code: 'kg',
  name: 'Kilogramo',
  dimension: 'MASS',
  baseFactor: '1000',
  standard: true,
  active: true,
  createdBy: 'system',
  createdAt: '2026-11-20T10:00:00Z',
};

async function render(roles: string[]) {
  await TestBed.configureTestingModule({
    imports: [UnitsPage],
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
  const fixture = TestBed.createComponent(UnitsPage);
  fixture.detectChanges();
  const http = TestBed.inject(HttpTestingController);
  http
    .match((request) => request.url === '/api/v1/inventario/units')
    .forEach((request) =>
      request.flush({
        content: [KG],
        page: { size: 20, number: 0, totalElements: 1, totalPages: 1 },
      }),
    );
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, http };
}

describe('UnitsPage', () => {
  it('lists the units with their dimension and factor', async () => {
    const { fixture } = await render(['CAJERO']);
    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('Kilogramo');
    expect(text).toContain('Masa');
    expect(text).toContain('1000 g');
  });

  it('shows the actions only to the ADMIN', async () => {
    const { fixture } = await render(['ADMIN']);
    const page = fixture.nativeElement as HTMLElement;

    expect(page.querySelector('[aria-label="Nueva unidad"]')).not.toBeNull();
    expect(page.querySelector('[aria-label="Editar"]')).not.toBeNull();
    expect(page.querySelector('[aria-label="Desactivar"]')).not.toBeNull();
  });

  it('a cashier only reads', async () => {
    const { fixture } = await render(['CAJERO']);
    const page = fixture.nativeElement as HTMLElement;

    expect(page.querySelector('[aria-label="Nueva unidad"]')).toBeNull();
    expect(page.querySelector('[aria-label="Editar"]')).toBeNull();
  });
});
