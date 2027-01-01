import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNzIcons } from 'ng-zorro-antd/icon';
import { DaySummary, Menu } from '../../api/generated/sales';
import { AuthService } from '../../core/auth/auth.service';
import { BrandService } from '../../core/brand/brand.service';
import { APP_CONFIG } from '../../core/config/app-config';
import { ICONS } from '../../core/theme/icons';
import { Home, greetingFor } from './home';

const SUMMARY: DaySummary = {
  date: '2027-01-01',
  sold: '142.50',
  orders: 18,
  averageTicket: '7.92',
  collected: '128.50',
  byMethod: [
    { method: 'CASH', amount: '80.00', payments: 10 },
    { method: 'TRANSFER', amount: '40.50', payments: 5 },
    { method: 'CARD', amount: '8.00', payments: 1 },
  ],
  credit: '14.00',
};

const MENU: Menu = [
  {
    dishId: 'd1',
    name: 'Lasaña',
    price: '6.00',
    vatRate: 15,
    mode: 'BATCH',
    available: true,
    portionsInStock: 6,
    extras: [],
  },
  {
    dishId: 'd2',
    name: 'Sopa del día',
    price: '3.00',
    vatRate: 15,
    mode: 'BATCH',
    available: true,
    portionsInStock: 2,
    extras: [],
  },
  {
    dishId: 'd3',
    name: 'Ají de carne',
    price: '5.00',
    vatRate: 15,
    mode: 'BATCH',
    available: false,
    portionsInStock: 0,
    extras: [],
  },
  {
    dishId: 'd4',
    name: 'Pasta al pesto',
    price: '6.00',
    vatRate: 15,
    mode: 'TO_ORDER',
    available: true,
    portionsInStock: null,
    extras: [],
  },
];

const PAGE = { size: 5, number: 0, totalElements: 0, totalPages: 0 };

const OPEN_ORDERS = {
  content: [
    {
      id: 'o21',
      number: 21,
      status: 'OPEN',
      customerName: 'Ana',
      total: '12.00',
      paid: '3.00',
      balance: '9.00',
      createdAt: '2027-01-01T17:00:00Z',
    },
    {
      id: 'o22',
      number: 22,
      status: 'OPEN',
      customerName: null,
      total: '6.00',
      paid: '6.00',
      balance: '0.00',
      createdAt: '2027-01-01T17:05:00Z',
    },
  ],
  page: { ...PAGE, totalElements: 2, totalPages: 1 },
};

const DEBTORS = {
  content: [
    {
      id: 'c1',
      name: 'Ana',
      phone: null,
      document: null,
      note: null,
      active: true,
      balance: '9.00',
      createdBy: 'vendedor1',
      createdAt: '2026-12-31T18:00:00Z',
    },
  ],
  page: { ...PAGE, totalElements: 1, totalPages: 1 },
};

describe('Home', () => {
  let http: HttpTestingController;

  function start(roles: string[]) {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideNzIcons(ICONS),
        {
          provide: APP_CONFIG,
          useValue: {
            auth: {},
            api: { sales: '/ventas', inventory: '/inventario', recipes: '/recetas' },
          },
        },
        {
          provide: AuthService,
          useValue: {
            username: signal('Eduardo'),
            roles: signal(roles),
            hasRole: (role: string) => roles.includes(role),
          },
        },
        { provide: BrandService, useValue: { name: signal('Al Vacío') } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(Home);
    fixture.detectChanges();
    return fixture;
  }

  function answerOrdersAndMenu() {
    http
      .expectOne((r) => r.url === '/ventas/orders' && r.params.get('status') === 'OPEN')
      .flush(OPEN_ORDERS);
    http.expectOne('/ventas/menu').flush(MENU);
  }

  function text(fixture: { nativeElement: HTMLElement }): string {
    return fixture.nativeElement.textContent ?? '';
  }

  afterEach(() => http.verify());

  it('shows the admin the figures of the day and every card', () => {
    const fixture = start(['ADMIN']);

    http.expectOne('/ventas/summary').flush(SUMMARY);
    answerOrdersAndMenu();
    http.expectOne('/inventario/alerts').flush([
      {
        kind: 'LOT_EXPIRED',
        severity: 'DANGER',
        title: '1 lote vencido',
        detail: 'Crema',
        count: 1,
      },
    ]);
    http.expectOne('/recetas/alerts').flush([]);
    http
      .expectOne((r) => r.url === '/ventas/customers' && r.params.get('withBalance') === 'true')
      .flush(DEBTORS);
    fixture.detectChanges();

    const page = text(fixture);
    expect(page).toContain('Eduardo');
    expect(page).toContain('Al Vacío');
    expect(page).toContain('$ 142.50');
    expect(page).toContain('Ticket promedio');
    expect(page).toContain('Efectivo $ 80.00');
    expect(page).toContain('$ 14.00');
    expect(page).toContain('#21 · Ana');
    expect(page).toContain('Falta $ 9.00');
    expect(page).toContain('Pagado');
    expect(page).toContain('1 lote vencido');
    expect(page).toContain('Nueva compra');
    // The dish that runs out first goes first
    const rows = [...fixture.nativeElement.querySelectorAll('.row.static')].map(
      (row) => (row as HTMLElement).textContent ?? '',
    );
    expect(rows[0]).toContain('Sopa del día');
    expect(rows[1]).toContain('Lasaña');
    expect(rows[2]).toContain('Agotado');
    expect(page).toContain('1 plato al momento disponibles');
  });

  it('does not ask for the money of the counter nor the alerts for a seller', () => {
    const fixture = start(['VENDEDOR']);

    answerOrdersAndMenu();
    http.expectNone('/ventas/summary');
    http.expectNone((r) => r.url === '/ventas/customers');
    http.expectNone('/inventario/alerts');
    fixture.detectChanges();

    const page = text(fixture);
    expect(page).not.toContain('Vendido hoy');
    expect(page).not.toContain('Fiados por cobrar');
    expect(page).not.toContain('Necesita atención');
    expect(page).not.toContain('Nueva compra');
    expect(page).toContain('Nuevo pedido');
    expect(page).toContain('Por entregar');
  });

  it('a card that fails shows its error and the others still work', () => {
    const fixture = start(['CAJERO']);

    http.expectOne('/ventas/summary').flush(null, { status: 503, statusText: 'Unavailable' });
    answerOrdersAndMenu();
    http.expectOne((r) => r.url === '/ventas/customers').flush(DEBTORS);
    fixture.detectChanges();

    const page = text(fixture);
    expect(page).toContain('No se pudieron cargar las cifras del día.');
    expect(page).toContain('#21 · Ana');
    expect(page).toContain('Lasaña');
    expect(page).not.toContain('Necesita atención');
  });
});

describe('greetingFor', () => {
  it('says good morning, good afternoon or good evening at the hour of Quito', () => {
    expect(greetingFor(new Date('2027-01-01T13:00:00Z'))).toBe('Buenos días');
    expect(greetingFor(new Date('2027-01-01T17:00:00Z'))).toBe('Buenas tardes');
    expect(greetingFor(new Date('2027-01-02T00:30:00Z'))).toBe('Buenas noches');
  });
});
