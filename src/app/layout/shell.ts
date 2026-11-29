import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzLayoutModule } from 'ng-zorro-antd/layout';
import { NzMenuModule } from 'ng-zorro-antd/menu';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { AuthService } from '../core/auth/auth.service';

/** Navigation entries of the side menu. */
interface NavItem {
  label: string;
  icon: string;
  link: string;
}

/** Realm roles shown in the header; other roles of the token are technical. */
const BUSINESS_ROLES = ['ADMIN', 'CAJERO', 'VENDEDOR'];

/** Frame of the backoffice: header with the user, side menu and the current screen. */
@Component({
  selector: 'erre-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    NzLayoutModule,
    NzMenuModule,
    NzIconModule,
    NzButtonModule,
    NzTagModule,
  ],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class Shell {
  protected readonly auth = inject(AuthService);

  protected readonly nav: NavItem[] = [{ label: 'Inicio', icon: 'home', link: '/' }];

  protected businessRoles(): string[] {
    return this.auth.roles().filter((role) => BUSINESS_ROLES.includes(role));
  }
}
