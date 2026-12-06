import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideNzIcons } from 'ng-zorro-antd/icon';
import { Item } from '../../../api/generated/inventory';
import { AuthService } from '../../../core/auth/auth.service';
import { APP_CONFIG } from '../../../core/config/app-config';
import { ICONS } from '../../../core/theme/icons';
import { ItemsPage } from './items-page';

const EGG: Item = {
  id: 'i4',
  name: 'Huevo',
  kind: 'PURCHASED',
  category: { id: 'c2', name: 'Lácteos' },
  stockUnit: 'unit',
  dimension: 'COUNT',
  minimumStock: '30',
  gramsPerUnit: '60',
  tracksLots: false,
  yieldPercent: '100',
  active: true,
  createdBy: 'eromero',
  createdAt: '2026-11-28T15:00:00Z',
};

async function render(roles: string[]) {
  await TestBed.configureTestingModule({
    imports: [ItemsPage],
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
  const fixture = TestBed.createComponent(ItemsPage);
  fixture.detectChanges();
  const http = TestBed.inject(HttpTestingController);
  const items = http.match((r) => r.url === '/api/v1/inventario/items');
  expect(items[0]?.request.params.get('active')).toBe('true');
  items.forEach((r) =>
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
  return fixture;
}

describe('ItemsPage', () => {
  it('lists the active items with their kind, unit and yield', async () => {
    const fixture = await render(['VENDEDOR']);
    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('Huevo');
    expect(text).toContain('Comprado');
    expect(text).toContain('30 unidades');
    expect(text).toContain('≈ 60 g c/u');
    expect(text).toContain('100 %');
  });

  it('everyone can see the yield; only the ADMIN changes items', async () => {
    const seller = await render(['VENDEDOR']);
    expect(seller.nativeElement.querySelector('[aria-label="Rendimiento"]')).not.toBeNull();
    expect(seller.nativeElement.querySelector('[aria-label="Nuevo ingrediente"]')).toBeNull();

    TestBed.resetTestingModule();
    const admin = await render(['ADMIN']);
    expect(admin.nativeElement.querySelector('[aria-label="Nuevo ingrediente"]')).not.toBeNull();
    expect(admin.nativeElement.querySelector('[aria-label="Editar"]')).not.toBeNull();
  });
});
