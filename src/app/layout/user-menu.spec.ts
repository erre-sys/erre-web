import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNzIcons } from 'ng-zorro-antd/icon';
import { AuthService } from '../core/auth/auth.service';
import { BrandService } from '../core/brand/brand.service';
import { ICONS } from '../core/theme/icons';
import { UserMenu } from './user-menu';

/** The protected members the template shows. */
interface MenuView {
  roles: () => string[];
  entries: () => { label: string; link: string }[];
}

async function render(roles: string[]) {
  await TestBed.configureTestingModule({
    imports: [UserMenu],
    providers: [
      provideRouter([]),
      provideNzIcons(ICONS),
      {
        provide: AuthService,
        useValue: {
          username: signal('Test QA'),
          roles: signal(roles),
          hasRole: (role: string) => roles.includes(role),
          logout: vi.fn(),
        },
      },
      { provide: BrandService, useValue: { brand: signal({ tertiaryColor: null }) } },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(UserMenu);
  fixture.detectChanges();
  const trigger = (fixture.nativeElement as HTMLElement).querySelector('button') as HTMLElement;
  return { trigger, view: fixture.componentInstance as unknown as MenuView };
}

describe('UserMenu', () => {
  it('shows who the user is with their business roles only', async () => {
    const { trigger, view } = await render(['ADMIN', 'offline_access']);

    expect(trigger.getAttribute('aria-label')).toBe('Preferencias de Test QA');
    expect(trigger.textContent).toContain('Test QA');
    expect(trigger.textContent).toContain('ADMIN');
    expect(view.roles()).toEqual(['ADMIN']);
  });

  it('offers the brand only to the ADMIN', async () => {
    const admin = await render(['ADMIN']);
    expect(admin.view.entries().map((entry) => entry.label)).toEqual(['Marca']);

    TestBed.resetTestingModule();
    const seller = await render(['VENDEDOR']);
    expect(seller.view.entries()).toEqual([]);
  });
});
