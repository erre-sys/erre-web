import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzLayoutModule } from 'ng-zorro-antd/layout';
import { NzMenuModule } from 'ng-zorro-antd/menu';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { AlertBell } from './alert-bell';
import { AuthService } from '../core/auth/auth.service';

/** Entry of the side menu: a screen, or a group of screens. */
interface NavItem {
  label: string;
  icon: string;
  link?: string;
  children?: NavItem[];
  /**
   * Realm roles that see the entry; all when omitted. Only hides the menu entry: the API checks the
   * permission again on every call.
   */
  roles?: string[];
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
    AlertBell,
  ],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class Shell {
  protected readonly auth = inject(AuthService);

  private readonly allNav: NavItem[] = [
    { label: 'Inicio', icon: 'home', link: '/' },
    {
      label: 'Inventario',
      icon: 'inbox',
      children: [
        {
          label: 'Compras',
          icon: 'shopping-cart',
          link: '/inventario/compras',
          roles: ['ADMIN', 'CAJERO'],
        },
        {
          label: 'Pagos',
          icon: 'wallet',
          link: '/inventario/pagos',
          roles: ['ADMIN', 'CAJERO'],
        },
        { label: 'Stock', icon: 'database', link: '/inventario/stock' },
        { label: 'Lotes', icon: 'field-time', link: '/inventario/lotes' },
        { label: 'Producción', icon: 'experiment', link: '/inventario/produccion' },
        { label: 'Insumos', icon: 'shopping', link: '/inventario/insumos' },
        { label: 'Categorías', icon: 'tags', link: '/inventario/categorias' },
        { label: 'Unidades', icon: 'calculator', link: '/inventario/unidades' },
        {
          label: 'Proveedores',
          icon: 'shop',
          link: '/inventario/proveedores',
          roles: ['ADMIN', 'CAJERO'],
        },
      ],
    },
  ];

  /**
   * The side menu folded to its icons. It folds by itself on narrow screens (below `lg`, 992 px);
   * the button of the header folds and unfolds it.
   */
  protected readonly collapsed = signal(false);

  /** The menu the user may see, by the roles of the token. */
  protected readonly nav = computed(() => this.visible(this.allNav));

  private visible(items: NavItem[]): NavItem[] {
    const roles = this.auth.roles();
    return items
      .filter((item) => !item.roles || item.roles.some((role) => roles.includes(role)))
      .map((item) => (item.children ? { ...item, children: this.visible(item.children) } : item));
  }

  protected businessRoles(): string[] {
    return this.auth.roles().filter((role) => BUSINESS_ROLES.includes(role));
  }
}
