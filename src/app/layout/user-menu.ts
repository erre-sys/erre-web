import { Component, computed, inject } from '@angular/core';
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
 * The user in the header: who they are (name and business roles) and, tapping it, the exit. The
 * settings of the business are in the gear next to it ({@link SettingsMenu}).
 */
@Component({
  selector: 'erre-user-menu',
  imports: [NzButtonModule, NzDropdownModule, NzIconModule, NzMenuModule, NzTagModule],
  styles: `
    .trigger {
      display: inline-flex;
      gap: 0.5rem;
      align-items: center;
    }
    .name {
      font-weight: 500;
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
      [nzDropdownMenu]="account"
      [attr.aria-label]="'Cuenta de ' + auth.username()"
    >
      <nz-icon nzType="user" />
      <span class="name">{{ auth.username() }}</span>
      @for (role of roles(); track role) {
        <nz-tag [nzColor]="tagColor()">{{ role }}</nz-tag>
      }
      <nz-icon nzType="down" class="caret" />
    </button>
    <nz-dropdown-menu #account="nzDropdownMenu">
      <ul nz-menu>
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

  protected readonly roles = computed(() =>
    this.auth.roles().filter((role) => BUSINESS_ROLES.includes(role)),
  );

  protected readonly tagColor = computed(() => this.brand.brand().tertiaryColor ?? 'cyan');
}
