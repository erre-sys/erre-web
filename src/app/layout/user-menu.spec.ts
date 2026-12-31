import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNzIcons } from 'ng-zorro-antd/icon';
import { AuthService } from '../core/auth/auth.service';
import { BrandService } from '../core/brand/brand.service';
import { ICONS } from '../core/theme/icons';
import { UserMenu, initialsOf } from './user-menu';

/** The protected members the template shows. */
interface MenuView {
  roles: () => string[];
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
      {
        provide: BrandService,
        useValue: { brand: signal({ primaryColor: '#1d2bc4', tertiaryColor: null }) },
      },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(UserMenu);
  fixture.detectChanges();
  const trigger = (fixture.nativeElement as HTMLElement).querySelector('button') as HTMLElement;
  return { trigger, view: fixture.componentInstance as unknown as MenuView };
}

describe('UserMenu', () => {
  it('shows only the initials of the user until it is tapped', async () => {
    const { trigger, view } = await render(['ADMIN', 'offline_access']);

    expect(trigger.getAttribute('aria-label')).toBe('Perfil de Test QA');
    expect(trigger.textContent?.trim()).toBe('TQ');
    expect(view.roles()).toEqual(['ADMIN']);
  });
});

describe('initialsOf', () => {
  it('takes the first letter of up to two words', () => {
    expect(initialsOf('Eduardo Romero')).toBe('ER');
    expect(initialsOf('  ana  ')).toBe('A');
    expect(initialsOf('Ana María López')).toBe('AM');
  });
});
