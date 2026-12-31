import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
import { AuthService } from './core/auth/auth.service';
import { Shell } from './layout/shell';

export const routes: Routes = [
  {
    path: '',
    component: Shell,
    children: [
      {
        path: '',
        title: 'Inicio',
        loadComponent: () => import('./features/home/home').then((m) => m.Home),
      },
      {
        path: 'catalogo/platos',
        title: 'Platos',
        loadComponent: () => import('./features/catalog/dishes-page').then((m) => m.DishesPage),
      },
      {
        path: 'ventas/mostrador',
        title: 'Mostrador',
        loadComponent: () => import('./features/sales/counter-page').then((m) => m.CounterPage),
      },
      {
        path: 'ventas/pedidos',
        title: 'Pedidos',
        loadComponent: () => import('./features/sales/orders-page').then((m) => m.OrdersPage),
      },
      {
        path: 'ventas/clientes',
        title: 'Clientes',
        loadComponent: () => import('./features/sales/customers-page').then((m) => m.CustomersPage),
      },
      {
        path: 'recetas',
        title: 'Recetas',
        loadComponent: () => import('./features/recipes/recipes-page').then((m) => m.RecipesPage),
      },
      {
        path: 'recetas/tandas',
        title: 'Tandas',
        loadComponent: () => import('./features/recipes/batches-page').then((m) => m.BatchesPage),
      },
      {
        path: 'recetas/nueva',
        title: 'Nueva receta',
        loadComponent: () => import('./features/recipes/recipe-editor').then((m) => m.RecipeEditor),
      },
      {
        path: 'recetas/:id',
        title: 'Receta',
        loadComponent: () => import('./features/recipes/recipe-editor').then((m) => m.RecipeEditor),
      },
      {
        path: 'inventario/unidades',
        title: 'Unidades de medida',
        loadComponent: () =>
          import('./features/inventory/units/units-page').then((m) => m.UnitsPage),
      },
      {
        path: 'inventario/ingredientes',
        title: 'Ingredientes',
        loadComponent: () =>
          import('./features/inventory/items/items-page').then((m) => m.ItemsPage),
      },
      {
        path: 'inventario/categorias',
        title: 'Categorías',
        loadComponent: () =>
          import('./features/inventory/categories/categories-page').then((m) => m.CategoriesPage),
      },
      {
        path: 'inventario/compras',
        title: 'Compras',
        loadComponent: () =>
          import('./features/inventory/purchases/purchases-page').then((m) => m.PurchasesPage),
      },
      {
        path: 'inventario/compras/nueva',
        title: 'Nueva compra',
        loadComponent: () =>
          import('./features/inventory/purchases/purchase-editor').then((m) => m.PurchaseEditor),
      },
      {
        path: 'inventario/compras/:id',
        title: 'Compra',
        loadComponent: () =>
          import('./features/inventory/purchases/purchase-editor').then((m) => m.PurchaseEditor),
      },
      {
        path: 'inventario/vencimientos',
        title: 'Vencimientos',
        loadComponent: () => import('./features/inventory/lots/lots-page').then((m) => m.LotsPage),
      },
      {
        path: 'inventario/existencias',
        title: 'Existencias',
        loadComponent: () =>
          import('./features/inventory/stock/stock-page').then((m) => m.StockPage),
      },
      {
        path: 'inventario/produccion',
        title: 'Producción',
        loadComponent: () =>
          import('./features/inventory/productions/productions-page').then(
            (m) => m.ProductionsPage,
          ),
      },
      {
        path: 'ajustes/marca',
        title: 'Marca',
        // Only hides the screen: erre-negocio checks the permission again when saving
        canActivate: [
          () => inject(AuthService).hasRole('ADMIN') || inject(Router).createUrlTree(['/']),
        ],
        loadComponent: () =>
          import('./features/settings/brand/brand-page').then((m) => m.BrandPage),
      },
      {
        path: 'ajustes/costeo',
        title: 'Costeo',
        // Only hides the screen: erre-recetas checks the permission again when saving
        canActivate: [
          () => inject(AuthService).hasRole('ADMIN') || inject(Router).createUrlTree(['/']),
        ],
        loadComponent: () =>
          import('./features/settings/costing/costing-page').then((m) => m.CostingPage),
      },
      // Old addresses, so saved links keep working
      { path: 'inventario/insumos', redirectTo: 'inventario/ingredientes' },
      { path: 'inventario/stock', redirectTo: 'inventario/existencias' },
      { path: 'inventario/lotes', redirectTo: 'inventario/vencimientos' },
      { path: 'inventario/pagos', redirectTo: 'inventario/compras' },
      {
        path: 'inventario/proveedores',
        title: 'Proveedores',
        loadComponent: () =>
          import('./features/inventory/suppliers/suppliers-page').then((m) => m.SuppliersPage),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
