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
    ],
  },
  { path: '**', redirectTo: '' },
];
