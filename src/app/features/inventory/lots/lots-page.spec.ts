import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNzIcons } from 'ng-zorro-antd/icon';
import { Lot } from '../../../api/generated/inventory';
import { APP_CONFIG } from '../../../core/config/app-config';
import { ICONS } from '../../../core/theme/icons';
import { LotsPage, expiry } from './lots-page';

const MILK: Lot = {
  id: 'l1',
  item: { id: 'i1', name: 'Leche' },
  stockUnit: 'ml',
  code: 'L-10',
  expiryDate: '2026-12-08',
  receivedOn: '2026-12-05',
  received: '10000',
  quantity: '9000',
  source: { type: 'PURCHASE', id: 'p1', number: 21 },
};

describe('LotsPage', () => {
  it('lists the lots with what is left and where they came from', async () => {
    await TestBed.configureTestingModule({
      imports: [LotsPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideNzIcons(ICONS),
        {
          provide: APP_CONFIG,
          useValue: { auth: { issuer: 'x', clientId: 'y' }, api: { inventory: '/api' } },
        },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(LotsPage);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http
      .match((r) => r.url === '/api/items')
      .forEach((r) =>
        r.flush({ content: [], page: { size: 100, number: 0, totalElements: 0, totalPages: 0 } }),
      );
    http
      .match((r) => r.url === '/api/lots')
      .forEach((r) =>
        r.flush({
          content: [MILK],
          page: { size: 20, number: 0, totalElements: 1, totalPages: 1 },
        }),
      );
    await fixture.whenStable();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';

    expect(text).toContain('Leche');
    expect(text).toContain('L-10');
    expect(text).toContain('08/12/2026');
    expect(text).toContain('9000 ml');
    expect(text).toContain('Compra 21');
  });

  it('says how soon a lot expires', () => {
    expect(expiry(MILK, '2026-12-09').label).toBe('Vencido');
    expect(expiry(MILK, '2026-12-08').label).toBe('Vence hoy');
    expect(expiry(MILK, '2026-12-07').label).toBe('Vence en 1 día');
    expect(expiry(MILK, '2026-12-03').label).toBe('Vence en 5 días');
    expect(expiry(MILK, '2026-11-01').color).toBe('default');
  });
});
