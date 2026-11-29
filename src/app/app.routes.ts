import { Routes } from '@angular/router';
import { Shell } from './layout/shell';

export const routes: Routes = [
  {
    path: '',
    component: Shell,
    children: [
      {
        path: '',
        title: 'Inicio · erre',
        loadComponent: () => import('./features/home/home').then((m) => m.Home),
      },
      {
        path: 'inventario/unidades',
        title: 'Unidades · erre',
        loadComponent: () =>
          import('./features/inventory/units/units-page').then((m) => m.UnitsPage),
      },
      {
        path: 'inventario/insumos',
        title: 'Insumos · erre',
        loadComponent: () =>
          import('./features/inventory/items/items-page').then((m) => m.ItemsPage),
      },
      {
        path: 'inventario/categorias',
        title: 'Categorías · erre',
        loadComponent: () =>
          import('./features/inventory/categories/categories-page').then((m) => m.CategoriesPage),
      },
      {
        path: 'inventario/proveedores',
        title: 'Proveedores · erre',
        loadComponent: () =>
          import('./features/inventory/suppliers/suppliers-page').then((m) => m.SuppliersPage),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
