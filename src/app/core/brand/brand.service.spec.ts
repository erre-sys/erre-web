import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { NzConfigService } from 'ng-zorro-antd/core/config';
import { APP_CONFIG } from '../config/app-config';
import { BrandService, ERRE_BRAND, ERRE_FAVICON } from './brand.service';

const AL_VACIO = {
  name: 'Al Vacío',
  primaryColor: '#7c2d12',
  secondaryColor: '#1e3a8a',
  tertiaryColor: null,
};

describe('BrandService', () => {
  let service: BrandService;
  let http: HttpTestingController;
  const style = document.documentElement.style;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: APP_CONFIG,
          useValue: { auth: { issuer: 'x', clientId: 'y' }, api: { business: '/api/negocio' } },
        },
      ],
    });
    service = TestBed.inject(BrandService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    for (const name of [
      '--ant-primary-1',
      '--ant-primary-2',
      '--erre-secondary',
      '--erre-tertiary',
    ]) {
      style.removeProperty(name);
    }
  });

  it('paints the app with the brand of the business', async () => {
    const loading = service.load();
    http.expectOne('/api/negocio/brand').flush(AL_VACIO);
    await loading;

    expect(service.name()).toBe('Al Vacío');
    expect(TestBed.inject(NzConfigService).getConfigForComponent('theme')?.primaryColor).toBe(
      '#7c2d12',
    );
    expect(style.getPropertyValue('--ant-primary-1')).toBe('#f2eae7');
    expect(style.getPropertyValue('--erre-secondary')).toBe('#1e3a8a');
    expect(style.getPropertyValue('--erre-tertiary')).toBe('');
  });

  it('keeps the brand of erre when erre-negocio does not answer', async () => {
    const loading = service.load();
    http.expectOne('/api/negocio/brand').flush(null, { status: 503, statusText: 'Unavailable' });
    await loading;

    expect(service.brand()).toEqual(ERRE_BRAND);
    expect(style.getPropertyValue('--erre-secondary')).toBe('');
  });

  it('removes a color the business no longer uses', () => {
    service.apply(AL_VACIO);
    service.apply({ ...AL_VACIO, secondaryColor: null, tertiaryColor: '#4c1d95' });

    expect(style.getPropertyValue('--erre-secondary')).toBe('');
    expect(style.getPropertyValue('--erre-tertiary')).toBe('#4c1d95');
  });

  it('shows the logo of the business in the tab, and the icon of erre without it', () => {
    const icon = () =>
      document.querySelector<HTMLLinkElement>('link[rel="icon"]')?.getAttribute('href');

    service.apply({ ...AL_VACIO, logoVersion: '0a1b2c3d4e5f6a7b' });
    expect(service.logoUrl()).toBe('/api/negocio/brand/logo?v=0a1b2c3d4e5f6a7b');
    expect(icon()).toBe('/api/negocio/brand/logo?v=0a1b2c3d4e5f6a7b');

    service.apply({ ...AL_VACIO, logoVersion: null });
    expect(service.logoUrl()).toBeNull();
    expect(icon()).toBe(ERRE_FAVICON);
  });
});
