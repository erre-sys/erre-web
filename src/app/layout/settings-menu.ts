import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzDropdownModule } from 'ng-zorro-antd/dropdown';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzMenuModule } from 'ng-zorro-antd/menu';
import { NzTooltipModule } from 'ng-zorro-antd/tooltip';
import { AuthService } from '../core/auth/auth.service';

/** A setting of the business, and the roles that see it (all when omitted). */
interface Setting {
  label: string;
  icon: string;
  link: string;
  roles?: string[];
}

/** Every setting of the business, in the order of the menu. */
const SETTINGS: Setting[] = [
  { label: 'Marca', icon: 'bg-colors', link: '/ajustes/marca', roles: ['ADMIN'] },
];

/**
 * The gear of the header: the settings of the business the user may change. It is not shown to
 * who may change none. Only hides entries: the API checks the permission again on every call.
 */
@Component({
  selector: 'erre-settings-menu',
  imports: [
    RouterLink,
    NzButtonModule,
    NzDropdownModule,
    NzIconModule,
    NzMenuModule,
    NzTooltipModule,
  ],
  template: `
    @if (entries().length) {
      <button
        nz-button
        nzType="text"
        nz-dropdown
        nzTrigger="click"
        nzPlacement="bottomRight"
        [nzDropdownMenu]="settings"
        nz-tooltip
        nzTooltipTitle="Configuración"
        aria-label="Configuración"
      >
        <nz-icon nzType="setting" />
      </button>
      <nz-dropdown-menu #settings="nzDropdownMenu">
        <ul nz-menu>
          @for (entry of entries(); track entry.link) {
            <li nz-menu-item>
              <a [routerLink]="entry.link">
                <nz-icon [nzType]="entry.icon" />
                {{ entry.label }}
              </a>
            </li>
          }
        </ul>
      </nz-dropdown-menu>
    }
  `,
})
export class SettingsMenu {
  private readonly auth = inject(AuthService);

  protected readonly entries = computed(() =>
    SETTINGS.filter(
      (entry) => !entry.roles || entry.roles.some((role) => this.auth.roles().includes(role)),
    ),
  );
}
