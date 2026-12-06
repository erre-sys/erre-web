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
        title: 'Unidades de medida · erre',
        loadComponent: () =>
          import('./features/inventory/units/units-page').then((m) => m.UnitsPage),
      },
      {
        path: 'inventario/ingredientes',
        title: 'Ingredientes · erre',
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
        path: 'inventario/vencimientos',
        title: 'Vencimientos · erre',
        loadComponent: () => import('./features/inventory/lots/lots-page').then((m) => m.LotsPage),
      },
      {
        path: 'inventario/existencias',
        title: 'Existencias · erre',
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
      // Old addresses, so saved links keep working
      { path: 'inventario/insumos', redirectTo: 'inventario/ingredientes' },
      { path: 'inventario/stock', redirectTo: 'inventario/existencias' },
      { path: 'inventario/lotes', redirectTo: 'inventario/vencimientos' },
      { path: 'inventario/pagos', redirectTo: 'inventario/compras' },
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
