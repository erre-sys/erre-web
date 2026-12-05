import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNzIcons } from 'ng-zorro-antd/icon';
import { APP_CONFIG } from '../core/config/app-config';
import { ICONS } from '../core/theme/icons';
import { AlertBell } from './alert-bell';

describe('AlertBell', () => {
  it('counts everything the alerts point at', async () => {
    await TestBed.configureTestingModule({
      imports: [AlertBell],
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
    const fixture = TestBed.createComponent(AlertBell);
    fixture.detectChanges();
    TestBed.inject(HttpTestingController)
      .expectOne('/api/alerts')
      .flush([
        {
          kind: 'LOT_EXPIRED',
          severity: 'DANGER',
          count: 1,
          title: 'Lotes vencidos',
          detail: '1 lote vencido todavía con stock: Leche.',
        },
        {
          kind: 'LOW_STOCK',
          severity: 'WARNING',
          count: 2,
          title: 'Stock bajo',
          detail: '2 insumos bajo su mínimo: Harina, Huevo.',
        },
      ]);
    fixture.detectChanges();
    await fixture.whenStable();

    const button = (fixture.nativeElement as HTMLElement).querySelector('button');
    expect(button?.getAttribute('aria-label')).toBe('Avisos: 3');
  });
});
