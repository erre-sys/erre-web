import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzTooltipModule } from 'ng-zorro-antd/tooltip';
import { DishQuery, DishesApi } from '../../api/catalog/dishes-api';
import { DishSummary } from '../../api/generated/catalog';
import { AuthService } from '../../core/auth/auth.service';
import { CellDef, Column, DataTable } from '../../shared/list/data-table';
import { pagedList } from '../../shared/list/paged-list';
import { MODE_LABELS } from '../recipes/labels';
import { DishDrawer } from './dish-drawer';

/**
 * The dishes that are sold: what the counter and the web offer, at what price, and whether they
 * are available now. Everyone sees them; only the ADMIN creates and changes them. The API checks
 * the permissions again; hiding the buttons is only for the user.
 */
@Component({
  selector: 'erre-dishes-page',
  imports: [
    FormsModule,
    NzInputModule,
    NzSelectModule,
    NzButtonModule,
    NzIconModule,
    NzTagModule,
    NzTooltipModule,
    DataTable,
    CellDef,
    DishDrawer,
  ],
  templateUrl: './dishes-page.html',
})
export class DishesPage {
  private readonly api = inject(DishesApi);
  private readonly auth = inject(AuthService);

  protected readonly canEdit = computed(() => this.auth.hasRole('ADMIN'));
  protected readonly modes = MODE_LABELS;

  protected readonly list = pagedList((query: DishQuery) => this.api.list(query), {}, []);

  protected readonly columns = computed<Column<DishSummary>[]>(() => [
    { key: 'name', title: 'Plato' },
    { key: 'recipe', title: 'Receta' },
    { key: 'price', title: 'Precio (con IVA)', align: 'right' },
    { key: 'available', title: 'Disponible' },
    { key: 'published', title: 'En la web' },
    { key: 'active', title: 'Estado', activeLabels: ['Activo', 'Inactivo'] },
  ]);

  protected readonly id = (dish: DishSummary) => dish.id;
  protected readonly inactive = (dish: DishSummary) => !dish.active;

  /** Filters bound to the toolbar. */
  protected text = '';
  protected published: boolean | null = null;
  protected available: boolean | null = null;

  /** The dish open in the drawer: its id, 'new' to create one, or null when closed. */
  protected readonly open = signal<string | null>(null);

  protected mode(dish: DishSummary): string {
    return this.modes[dish.mode];
  }

  protected changed(): void {
    this.list.reload();
  }
}
