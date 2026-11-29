import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzPopconfirmModule } from 'ng-zorro-antd/popconfirm';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzTooltipModule } from 'ng-zorro-antd/tooltip';
import { Dimension, Unit } from '../../../api/generated/inventory';
import { UnitQuery, UnitsApi } from '../../../api/inventory/units-api';
import { problemMessage } from '../../../api/problem';
import { AuthService } from '../../../core/auth/auth.service';
import { CellDef, Column, DataTable } from '../../../shared/list/data-table';
import { pagedList } from '../../../shared/list/paged-list';
import { DIMENSION_BASE_LABEL, DIMENSION_LABELS, DIMENSIONS } from '../labels';
import { UnitForm } from './unit-form';

/**
 * Units of measure: paginated list with filters; the ADMIN creates, renames and (in)activates.
 * The API checks the permissions again; hiding the buttons is only for the user.
 */
@Component({
  selector: 'erre-units-page',
  imports: [
    FormsModule,
    NzInputModule,
    NzSelectModule,
    NzButtonModule,
    NzIconModule,
    NzTagModule,
    NzPopconfirmModule,
    NzTooltipModule,
    DataTable,
    CellDef,
    UnitForm,
  ],
  templateUrl: './units-page.html',
  styleUrl: './units-page.scss',
})
export class UnitsPage {
  private readonly api = inject(UnitsApi);
  private readonly messages = inject(NzMessageService);
  private readonly auth = inject(AuthService);

  protected readonly canEdit = computed(() => this.auth.hasRole('ADMIN'));
  protected readonly labels = DIMENSION_LABELS;
  protected readonly dimensions = DIMENSIONS;

  protected readonly list = pagedList(
    (query: UnitQuery) => this.api.list(query),
    { sort: 'code,asc' },
    ['code', 'name', 'dimension'],
  );

  protected readonly columns = computed<Column<Unit>[]>(() => [
    { key: 'code', title: 'Código', sortable: true, sortedByDefault: true },
    { key: 'name', title: 'Nombre', sortable: true },
    {
      key: 'dimension',
      title: 'Dimensión',
      sortable: true,
      value: (unit) => DIMENSION_LABELS[unit.dimension],
    },
    {
      key: 'baseFactor',
      title: 'Equivale a',
      align: 'right',
      value: (unit) => `${unit.baseFactor} ${DIMENSION_BASE_LABEL[unit.dimension]}`,
    },
    { key: 'standard', title: 'Tipo' },
    { key: 'active', title: 'Estado', activeLabels: ['Activa', 'Inactiva'] },
    { key: 'actions', title: 'Acciones', align: 'right', visible: this.canEdit() },
  ]);

  protected readonly code = (unit: Unit) => unit.code;
  protected readonly inactive = (unit: Unit) => !unit.active;

  /** Filters bound to the toolbar. */
  protected text = '';
  protected dimension: Dimension | null = null;
  protected active: boolean | null = null;

  protected readonly formVisible = signal(false);
  protected readonly editing = signal<Unit | null>(null);

  protected openCreate(): void {
    this.editing.set(null);
    this.formVisible.set(true);
  }

  protected openEdit(unit: Unit): void {
    this.editing.set(unit);
    this.formVisible.set(true);
  }

  protected onSaved(unit: Unit): void {
    const created = this.editing() === null;
    this.formVisible.set(false);
    this.messages.success(created ? `Unidad «${unit.code}» creada.` : 'Cambios guardados.');
    this.list.reload();
  }

  protected toggleActive(unit: Unit): void {
    this.api.update(unit.code, { active: !unit.active }).subscribe({
      next: (updated) => {
        this.messages.success(
          updated.active ? `«${unit.name}» está activa.` : `«${unit.name}» está inactiva.`,
        );
        this.list.reload();
      },
      error: (error: unknown) => this.messages.error(problemMessage(error)),
    });
  }
}
