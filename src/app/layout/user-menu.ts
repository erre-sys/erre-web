import { Component, computed, inject } from '@angular/core';
import { NzAvatarModule } from 'ng-zorro-antd/avatar';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzDropdownModule } from 'ng-zorro-antd/dropdown';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzMenuModule } from 'ng-zorro-antd/menu';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { AuthService } from '../core/auth/auth.service';
import { BrandService } from '../core/brand/brand.service';

/** Realm roles shown to the user; other roles of the token are technical. */
export const BUSINESS_ROLES = ['ADMIN', 'CAJERO', 'VENDEDOR'];

/**
 * The user in the header: only an icon with their initials. Tapping it opens their profile, with
 * their name and business roles, and the exit.
 */
@Component({
  selector: 'erre-user-menu',
  imports: [
    NzAvatarModule,
    NzButtonModule,
    NzDropdownModule,
    NzIconModule,
    NzMenuModule,
    NzTagModule,
  ],
  styles: `
    .trigger {
      padding: 0 0.25rem;
    }
    .profile {
      display: flex;
      gap: 0.75rem;
      align-items: center;
      min-width: 13rem;
      padding: 0.75rem 1rem;
    }
    .profile strong {
      display: block;
    }
    .roles {
      margin-top: 0.25rem;
    }
    .exit {
      width: 100%;
      padding: 0;
      color: inherit;
      font: inherit;
      text-align: left;
      background: none;
      border: 0;
      cursor: pointer;
    }
  `,
  template: `
    <button
      nz-button
      nzType="text"
      class="trigger"
      nz-dropdown
      nzTrigger="click"
      nzPlacement="bottomRight"
      [nzDropdownMenu]="profile"
      [attr.aria-label]="'Perfil de ' + auth.username()"
    >
      <nz-avatar [nzText]="initials()" [style.background-color]="avatarColor()" />
    </button>
    <nz-dropdown-menu #profile="nzDropdownMenu">
      <div class="profile">
        <nz-avatar nzSize="large" [nzText]="initials()" [style.background-color]="avatarColor()" />
        <div>
          <strong>{{ auth.username() }}</strong>
          <div class="roles">
            @for (role of roles(); track role) {
              <nz-tag [nzColor]="tagColor()">{{ role }}</nz-tag>
            }
          </div>
        </div>
      </div>
      <ul nz-menu>
        <li nz-menu-divider></li>
        <li nz-menu-item nzDanger>
          <button type="button" class="exit" (click)="auth.logout()">
            <nz-icon nzType="logout" />
            Cerrar sesión
          </button>
        </li>
      </ul>
    </nz-dropdown-menu>
  `,
})
export class UserMenu {
  protected readonly auth = inject(AuthService);
  private readonly brand = inject(BrandService);

  protected readonly roles = computed(() =>
    this.auth.roles().filter((role) => BUSINESS_ROLES.includes(role)),
  );

  /** "Test QA" → "TQ"; one word → its first letter. */
  protected readonly initials = computed(() => initialsOf(this.auth.username()));

  protected readonly tagColor = computed(() => this.brand.brand().tertiaryColor ?? 'cyan');

  /** The main color of the brand, so the icon goes with it. */
  protected readonly avatarColor = computed(() => this.brand.brand().primaryColor);
}

/** The initials of a name, at most two: "Eduardo Romero" → "ER", "ana" → "A". */
export function initialsOf(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('');
}
