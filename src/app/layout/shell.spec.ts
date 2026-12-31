import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNzIcons } from 'ng-zorro-antd/icon';
import { AuthService } from '../core/auth/auth.service';
import { BrandService } from '../core/brand/brand.service';
import { APP_CONFIG } from '../core/config/app-config';
import { ICONS } from '../core/theme/icons';
import { Shell } from './shell';

/** The protected member the template shows. */
interface ShellView {
  sections: () => { label: string; items: { label: string }[]; bottom: boolean }[];
}

async function render(roles: string[]) {
  TestBed.resetTestingModule();
  await TestBed.configureTestingModule({
    imports: [Shell],
    providers: [
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      provideNzIcons(ICONS),
      {
        provide: APP_CONFIG,
        useValue: { auth: {}, api: { inventory: '/api', recipes: '/recetas' } },
      },
      {
        provide: AuthService,
        useValue: {
          username: signal('Test QA'),
          roles: signal(roles),
          hasRole: (role: string) => roles.includes(role),
          logout: () => undefined,
        },
      },
      {
        provide: BrandService,
        useValue: {
          brand: signal({ secondaryColor: null, tertiaryColor: null }),
          name: signal('Al Vacío'),
          logoUrl: signal(null),
        },
      },
    ],
  }).compileComponents();
  return TestBed.createComponent(Shell).componentInstance as unknown as ShellView;
}

describe('Shell', () => {
  it('puts the configuration at the foot of the side menu for the ADMIN', async () => {
    const sections = (await render(['ADMIN'])).sections();

    expect(sections.map((section) => section.label)).toEqual(['Menú principal', 'Configuración']);
    expect(sections[1].bottom).toBe(true);
  });

  it('shows no configuration to who may change none', async () => {
    const sections = (await render(['VENDEDOR'])).sections();

    expect(sections.map((section) => section.label)).toEqual(['Menú principal']);
  });
});
