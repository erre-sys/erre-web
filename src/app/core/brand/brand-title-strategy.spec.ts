import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, TitleStrategy, provideRouter } from '@angular/router';
import { APP_CONFIG } from '../config/app-config';
import { BrandTitleStrategy } from './brand-title-strategy';
import { BrandService, ERRE_BRAND } from './brand.service';

@Component({ template: '' })
class Screen {}

describe('BrandTitleStrategy', () => {
  it('names the screen and the business, and follows a new name', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: 'compras', title: 'Compras', component: Screen }]),
        { provide: TitleStrategy, useClass: BrandTitleStrategy },
        {
          provide: APP_CONFIG,
          useValue: { auth: { issuer: 'x', clientId: 'y' }, api: { business: '/api/negocio' } },
        },
      ],
    });
    const title = TestBed.inject(Title);

    await TestBed.inject(Router).navigateByUrl('/compras');
    expect(title.getTitle()).toBe('Compras · erre');

    TestBed.inject(BrandService).apply({ ...ERRE_BRAND, name: 'Al Vacío' });
    TestBed.tick();
    expect(title.getTitle()).toBe('Compras · Al Vacío');
  });
});
