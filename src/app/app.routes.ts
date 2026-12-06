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
        path: 'inventario/compras',
        title: 'Compras · erre',
        loadComponent: () =>
          import('./features/inventory/purchases/purchases-page').then((m) => m.PurchasesPage),
      },
      {
        path: 'inventario/compras/nueva',
        title: 'Nueva compra · erre',
        loadComponent: () =>
          import('./features/inventory/purchases/purchase-editor').then((m) => m.PurchaseEditor),
      },
      {
        path: 'inventario/compras/:id',
        title: 'Compra · erre',
        loadComponent: () =>
          import('./features/inventory/purchases/purchase-editor').then((m) => m.PurchaseEditor),
      },
      {
        path: 'inventario/pagos',
        title: 'Pagos a proveedores · erre',
        loadComponent: () =>
          import('./features/inventory/payments/payments-page').then((m) => m.PaymentsPage),
      },
      {
        path: 'inventario/lotes',
        title: 'Lotes · erre',
        loadComponent: () => import('./features/inventory/lots/lots-page').then((m) => m.LotsPage),
      },
      {
        path: 'inventario/stock',
        title: 'Stock · erre',
        loadComponent: () =>
          import('./features/inventory/stock/stock-page').then((m) => m.StockPage),
      },
      {
        path: 'inventario/produccion',
        title: 'Producción · erre',
        loadComponent: () =>
          import('./features/inventory/productions/productions-page').then(
            (m) => m.ProductionsPage,
          ),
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
