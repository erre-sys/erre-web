import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzLayoutModule } from 'ng-zorro-antd/layout';
import { NzMenuModule } from 'ng-zorro-antd/menu';
import { AlertBell } from './alert-bell';
import { UserMenu } from './user-menu';
import { AuthService } from '../core/auth/auth.service';
import { BrandService } from '../core/brand/brand.service';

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

/**
 * Frame of the backoffice: header with the bell and the user, side menu with the screens and, at its
 * foot, the configuration (like Outline), and the screen.
 */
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
    AlertBell,
    UserMenu,
  ],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class Shell {
  protected readonly auth = inject(AuthService);
  protected readonly brand = inject(BrandService);

  private readonly allNav: NavItem[] = [
    { label: 'Inicio', icon: 'home', link: '/' },
    {
      label: 'Ventas',
      icon: 'dollar',
      children: [
        { label: 'Mostrador', icon: 'shop', link: '/ventas/mostrador' },
        { label: 'Pedidos', icon: 'profile', link: '/ventas/pedidos' },
        { label: 'Clientes', icon: 'team', link: '/ventas/clientes' },
      ],
    },
    {
      label: 'Catálogo',
      icon: 'appstore',
      children: [{ label: 'Platos', icon: 'coffee', link: '/catalogo/platos' }],
    },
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
        { label: 'Existencias', icon: 'database', link: '/inventario/existencias' },
        { label: 'Vencimientos', icon: 'field-time', link: '/inventario/vencimientos' },
        { label: 'Producción', icon: 'experiment', link: '/inventario/produccion' },
        { label: 'Ingredientes', icon: 'shopping', link: '/inventario/ingredientes' },
        { label: 'Categorías', icon: 'tags', link: '/inventario/categorias' },
        { label: 'Unidades de medida', icon: 'calculator', link: '/inventario/unidades' },
        {
          label: 'Proveedores',
          icon: 'shop',
          link: '/inventario/proveedores',
          roles: ['ADMIN', 'CAJERO'],
        },
      ],
    },
    {
      label: 'Recetas',
      icon: 'book',
      children: [
        { label: 'Recetas', icon: 'file-text', link: '/recetas' },
        { label: 'Tandas', icon: 'fire', link: '/recetas/tandas' },
        { label: 'Costeo', icon: 'calculator', link: '/ajustes/costeo', roles: ['ADMIN'] },
      ],
    },
  ];

  /** The foot of the side menu: the settings of the business. */
  private readonly allSettings: NavItem[] = [
    {
      label: 'Configuración',
      icon: 'setting',
      children: [{ label: 'Marca', icon: 'bg-colors', link: '/ajustes/marca', roles: ['ADMIN'] }],
    },
  ];

  /**
   * The side menu folded to its icons. It folds by itself on narrow screens (below `lg`, 992 px);
   * the button of the header folds and unfolds it.
   */
  protected readonly collapsed = signal(false);

  /** The menu the user may see, by the roles of the token. */
  protected readonly nav = computed(() => this.visible(this.allNav));

  /** The screens on top and the configuration at the foot, each a menu of its own. */
  protected readonly sections = computed(() =>
    [
      { label: 'Menú principal', items: this.nav(), bottom: false },
      { label: 'Configuración', items: this.visible(this.allSettings), bottom: true },
    ].filter((section) => section.items.length > 0),
  );

  private visible(items: NavItem[]): NavItem[] {
    const roles = this.auth.roles();
    return items
      .filter((item) => !item.roles || item.roles.some((role) => roles.includes(role)))
      .map((item) => (item.children ? { ...item, children: this.visible(item.children) } : item))
      .filter((item) => !item.children || item.children.length > 0);
  }
}
