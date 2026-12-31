import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzDropdownModule } from 'ng-zorro-antd/dropdown';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzMenuModule } from 'ng-zorro-antd/menu';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { AuthService } from '../core/auth/auth.service';
import { BrandService } from '../core/brand/brand.service';

/** Realm roles shown to the user; other roles of the token are technical. */
export const BUSINESS_ROLES = ['ADMIN', 'CAJERO', 'VENDEDOR'];

/** An entry of the preferences, and the roles that see it (all when omitted). */
interface Preference {
  label: string;
  icon: string;
  link: string;
  roles?: string[];
}

/**
 * Everything about the user in one place: tapping the name opens their preferences, with who they
 * are, the settings they may change (the brand, for the ADMIN) and the exit. Only hides entries:
 * the API checks the permission again on every call.
 */
@Component({
  selector: 'erre-user-menu',
  imports: [RouterLink, NzButtonModule, NzDropdownModule, NzIconModule, NzMenuModule, NzTagModule],
  styles: `
    .trigger {
      display: inline-flex;
      gap: 0.5rem;
      align-items: center;
    }
    .name {
      font-weight: 500;
    }
    .who {
      padding: 0.5rem 0.75rem;
      cursor: default;
    }
    .who strong {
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
    /* On a phone, only the icon */
    @media (max-width: 575px) {
      .trigger .name,
      .trigger nz-tag,
      .trigger .caret {
        display: none;
      }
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
      [nzDropdownMenu]="preferences"
      [attr.aria-label]="'Preferencias de ' + auth.username()"
    >
      <nz-icon nzType="user" />
      <span class="name">{{ auth.username() }}</span>
      @for (role of roles(); track role) {
        <nz-tag [nzColor]="tagColor()">{{ role }}</nz-tag>
      }
      <nz-icon nzType="down" class="caret" />
    </button>
    <nz-dropdown-menu #preferences="nzDropdownMenu">
      <ul nz-menu>
        <li class="who" aria-hidden="true">
          <strong>{{ auth.username() }}</strong>
          <div class="roles">
            @for (role of roles(); track role) {
              <nz-tag [nzColor]="tagColor()">{{ role }}</nz-tag>
            }
          </div>
        </li>
        <li nz-menu-divider></li>
        @for (entry of entries(); track entry.link) {
          <li nz-menu-item>
            <a [routerLink]="entry.link">
              <nz-icon [nzType]="entry.icon" />
              {{ entry.label }}
            </a>
          </li>
        }
        @if (entries().length) {
          <li nz-menu-divider></li>
        }
        <li nz-menu-item nzDanger>
          <button type="button" class="exit" (click)="auth.logout()">
            <nz-icon nzType="logout" />
            Salir
          </button>
        </li>
      </ul>
    </nz-dropdown-menu>
  `,
})
export class UserMenu {
  protected readonly auth = inject(AuthService);
  private readonly brand = inject(BrandService);

  private readonly all: Preference[] = [
    { label: 'Marca', icon: 'bg-colors', link: '/ajustes/marca', roles: ['ADMIN'] },
  ];

  protected readonly roles = computed(() =>
    this.auth.roles().filter((role) => BUSINESS_ROLES.includes(role)),
  );

  protected readonly entries = computed(() =>
    this.all.filter(
      (entry) => !entry.roles || entry.roles.some((role) => this.auth.roles().includes(role)),
    ),
  );

  protected readonly tagColor = computed(() => this.brand.brand().tertiaryColor ?? 'cyan');
}
