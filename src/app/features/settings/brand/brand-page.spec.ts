import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNzIcons } from 'ng-zorro-antd/icon';
import { BrandService } from '../../../core/brand/brand.service';
import { APP_CONFIG } from '../../../core/config/app-config';
import { ICONS } from '../../../core/theme/icons';
import { BrandPage } from './brand-page';

async function render(): Promise<ComponentFixture<BrandPage>> {
  await TestBed.configureTestingModule({
    imports: [BrandPage],
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideNzIcons(ICONS),
      {
        provide: APP_CONFIG,
        useValue: { auth: { issuer: 'x', clientId: 'y' }, api: { business: '/api/negocio' } },
      },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(BrandPage);
  fixture.detectChanges();
  await fixture.whenStable();
  return fixture;
}

function type(fixture: ComponentFixture<BrandPage>, id: string, value: string): void {
  const input = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(`#${id}`);
  if (!input) {
    throw new Error(`No field #${id}`);
  }
  input.value = value;
  input.dispatchEvent(new Event('input'));
  input.dispatchEvent(new Event('blur'));
  fixture.detectChanges();
}

function text(fixture: ComponentFixture<BrandPage>): string {
  return (fixture.nativeElement as HTMLElement).textContent ?? '';
}

function save(fixture: ComponentFixture<BrandPage>): void {
  (fixture.nativeElement as HTMLElement)
    .querySelector<HTMLButtonElement>('button[type="submit"]')
    ?.click();
  fixture.detectChanges();
}

describe('BrandPage', () => {
  afterEach(() => {
    for (const name of ['--ant-primary-1', '--ant-primary-2', '--erre-secondary']) {
      document.documentElement.style.removeProperty(name);
    }
  });

  it('starts with the current brand and its contrast', async () => {
    const fixture = await render();

    const name = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('#name');
    expect(name?.value).toBe('erre');
    expect(text(fixture)).toContain(
      'Botones, enlaces y la opción elegida del menú. Contraste con texto blanco: 5,5:1.',
    );
    expect(text(fixture)).toContain('Etiquetas y destacados. Opcional.');
    expect(text(fixture)).not.toContain('undefined');
  });

  it('warns about an unreadable color while typing, and does not send it', async () => {
    const fixture = await render();

    type(fixture, 'primaryColor', '#14b8a6');
    save(fixture);

    expect(text(fixture)).toContain(
      'Con texto blanco no se lee bien (contraste 2,5:1; el mínimo es 4,5:1).',
    );
    TestBed.inject(HttpTestingController).expectNone('/api/negocio/brand');
  });

  it('saves the brand and paints the app with it', async () => {
    const fixture = await render();
    type(fixture, 'name', ' Al Vacío ');
    type(fixture, 'primaryColor', '#7c2d12');
    type(fixture, 'secondaryColor', '#1e3a8a');

    save(fixture);
    const request = TestBed.inject(HttpTestingController).expectOne('/api/negocio/brand');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({
      name: 'Al Vacío',
      primaryColor: '#7c2d12',
      secondaryColor: '#1e3a8a',
    });
    request.flush({
      name: 'Al Vacío',
      primaryColor: '#7c2d12',
      secondaryColor: '#1e3a8a',
      tertiaryColor: null,
    });

    expect(TestBed.inject(BrandService).name()).toBe('Al Vacío');
    expect(document.documentElement.style.getPropertyValue('--erre-secondary')).toBe('#1e3a8a');
  });

  it('shows the errors of erre-negocio next to each field', async () => {
    const fixture = await render();

    save(fixture);
    TestBed.inject(HttpTestingController)
      .expectOne('/api/negocio/brand')
      .flush(
        {
          title: 'Datos no válidos',
          status: 400,
          code: 'VALIDATION_FAILED',
          errors: [{ field: 'name', message: 'Debe tener entre 1 y 60 caracteres.' }],
        },
        { status: 400, statusText: 'Bad Request' },
      );
    fixture.detectChanges();

    expect(text(fixture)).toContain('Debe tener entre 1 y 60 caracteres.');
  });

  describe('logo', () => {
    const LOGO_URL = '/api/negocio/brand/logo?v=0a1b2c3d4e5f6a7b';

    function choose(fixture: ComponentFixture<BrandPage>, file: File): void {
      const input = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
        'input[type="file"]',
      );
      if (!input) {
        throw new Error('No file input');
      }
      Object.defineProperty(input, 'files', { value: [file], configurable: true });
      input.dispatchEvent(new Event('change'));
      fixture.detectChanges();
    }

    function png(bytes = 10): File {
      return new File([new Uint8Array(bytes)], 'logo.png', { type: 'image/png' });
    }

    it('uploads the chosen image and shows it everywhere', async () => {
      const fixture = await render();
      expect(text(fixture)).toContain('Sin logo');

      const file = png();
      choose(fixture, file);
      const request = TestBed.inject(HttpTestingController).expectOne('/api/negocio/brand/logo');
      expect(request.request.method).toBe('PUT');
      expect(request.request.body).toBe(file);
      expect(request.request.headers.get('Content-Type')).toBe('image/png');
      request.flush({ ...TestBed.inject(BrandService).brand(), logoVersion: '0a1b2c3d4e5f6a7b' });
      fixture.detectChanges();

      expect(TestBed.inject(BrandService).logoUrl()).toBe(LOGO_URL);
      const logo = (fixture.nativeElement as HTMLElement).querySelector<HTMLImageElement>(
        '.logo-box img',
      );
      expect(logo?.getAttribute('src')).toBe(LOGO_URL);
      expect(text(fixture)).toContain('Cambiar logo');
    });

    it('does not send a file erre-negocio would reject', async () => {
      const fixture = await render();

      choose(fixture, new File(['<svg/>'], 'logo.svg', { type: 'image/svg+xml' }));
      expect(text(fixture)).toContain('El logo debe ser una imagen PNG, JPEG o WebP.');

      choose(fixture, png(1024 * 1024 + 1));
      expect(text(fixture)).toContain('El logo debe pesar hasta 1 MB.');

      TestBed.inject(HttpTestingController).expectNone('/api/negocio/brand/logo');
    });

    it('shows the message of erre-negocio when it rejects the image', async () => {
      const fixture = await render();

      choose(fixture, png());
      TestBed.inject(HttpTestingController).expectOne('/api/negocio/brand/logo').flush(
        {
          title: 'Logo no válido',
          status: 400,
          code: 'INVALID_LOGO',
          detail: 'El logo debe ser una imagen PNG, JPEG o WebP.',
        },
        { status: 400, statusText: 'Bad Request' },
      );
      fixture.detectChanges();

      expect(text(fixture)).toContain('El logo debe ser una imagen PNG, JPEG o WebP.');
      expect(TestBed.inject(BrandService).logoUrl()).toBeNull();
    });

    it('removes the logo', async () => {
      const fixture = await render();
      const brands = TestBed.inject(BrandService);
      brands.apply({ ...brands.brand(), logoVersion: '0a1b2c3d4e5f6a7b' });
      fixture.detectChanges();

      (fixture.componentInstance as unknown as { removeLogo(): void }).removeLogo();
      const request = TestBed.inject(HttpTestingController).expectOne('/api/negocio/brand/logo');
      expect(request.request.method).toBe('DELETE');
      request.flush({ ...brands.brand(), logoVersion: null });
      fixture.detectChanges();

      expect(brands.logoUrl()).toBeNull();
      expect(text(fixture)).toContain('Sin logo');
    });
  });
});
