import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { APP_CONFIG } from '../../core/config/app-config';
import { EventReplaysApi } from './event-replays-api';

describe('EventReplaysApi', () => {
  it('asks inventory to publish everything again', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: APP_CONFIG, useValue: { auth: {}, api: { inventory: '/api/v1/inventario' } } },
      ],
    });
    let units = 0;
    TestBed.inject(EventReplaysApi)
      .replay()
      .subscribe((sent) => (units = sent.units));

    const request = TestBed.inject(HttpTestingController).expectOne(
      '/api/v1/inventario/event-replays',
    );
    expect(request.request.method).toBe('POST');
    request.flush({ units: 6, items: 42, costs: 42 }, { status: 202, statusText: 'Accepted' });
    expect(units).toBe(6);
  });
});
