import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Menu } from '../../api/generated/sales';
import { AuthService } from '../../core/auth/auth.service';
import { APP_CONFIG } from '../../core/config/app-config';
import { CounterPage } from './counter-page';

const MENU: Menu = [
  {
    dishId: 'd1',
    name: 'Sanduche',
    price: '4.50',
    vatRate: 15,
    mode: 'BATCH',
    available: true,
    portionsInStock: 5,
    extras: [{ id: 'e1', name: 'Doble queso', price: '0.75' }],
  },
  {
    dishId: 'd2',
    name: 'Lasaña',
    price: '6.00',
    vatRate: 15,
    mode: 'BATCH',
    available: false,
    portionsInStock: 0,
    extras: [],
  },
];

const ORDER = {
  id: 'o1',
  number: 7,
  status: 'OPEN',
  customer: null,
  note: null,
  lines: [
    {
      dishId: 'd1',
      name: 'Lasaña',
      quantity: 1,
      unitPrice: '4.50',
      vatRate: 15,
      extras: [],
      total: '4.50',
    },
  ],
  totals: { base: '3.91', vat: '0.59', total: '4.50' },
  payments: [],
  paid: '0.00',
  balance: '4.50',
  createdBy: 'vendedor1',
  createdAt: '2026-12-31T18:00:00Z',
  deliveredBy: null,
  deliveredAt: null,
  cancelledBy: null,
  cancelledAt: null,
  cancelReason: null,
};

describe('CounterPage', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: APP_CONFIG, useValue: { auth: {}, api: { sales: '/api' } } },
        { provide: AuthService, useValue: { hasRole: () => true } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  function start() {
    const fixture = TestBed.createComponent(CounterPage);
    fixture.detectChanges();
    http.expectOne('/api/menu').flush(MENU);
    http
      .expectOne((r) => r.url === '/api/customers')
      .flush({ content: [], page: { size: 100, number: 0, totalElements: 0, totalPages: 0 } });
    fixture.detectChanges();
    return fixture;
  }

  it('adds the dish tapped, adds up again when tapped twice, and skips one not available', () => {
    const fixture = start();
    const buttons = fixture.nativeElement.querySelectorAll('button.dish') as HTMLButtonElement[];

    buttons[0].click();
    buttons[0].click();
    buttons[1].click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.line').length).toBe(1);
    expect(fixture.nativeElement.querySelector('.total strong').textContent).toContain('9.00');
  });

  it('takes the order with its lines and opens it to charge it', () => {
    const fixture = start();
    (fixture.nativeElement.querySelector('button.dish') as HTMLButtonElement).click();
    fixture.detectChanges();

    const take = [...fixture.nativeElement.querySelectorAll('button')].find((button) =>
      (button as HTMLButtonElement).textContent?.includes('Tomar pedido'),
    ) as HTMLButtonElement;
    take.click();

    const request = http.expectOne('/api/orders');
    expect(request.request.body).toEqual({
      customerId: null,
      note: null,
      lines: [{ dishId: 'd1', quantity: 1, extraIds: [] }],
    });
    request.flush({ id: 'o1', number: 7 });
    fixture.detectChanges();
    http.expectOne('/api/orders/o1').flush(ORDER);
    fixture.detectChanges();
    expect(document.body.textContent).toContain('Falta $ 4.50');
    expect(fixture.nativeElement.querySelectorAll('.line').length).toBe(0);
  });
});
