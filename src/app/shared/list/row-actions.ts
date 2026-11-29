import { Component, computed, input, output } from '@angular/core';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzPopconfirmModule } from 'ng-zorro-antd/popconfirm';
import { NzTooltipModule } from 'ng-zorro-antd/tooltip';

/**
 * Edit and (in)activate buttons of a row, as icons with a tooltip and an accessible name. Nothing is
 * deleted in erre: deactivating asks for confirmation, activating does not. Extra buttons of the
 * row (such as the yield of an item) go inside, before these.
 */
@Component({
  selector: 'erre-row-actions',
  imports: [NzButtonModule, NzIconModule, NzPopconfirmModule, NzTooltipModule],
  template: `
    <ng-content />
    @if (canEdit()) {
      <button
        nz-button
        nzType="text"
        nz-tooltip
        nzTooltipTitle="Editar"
        aria-label="Editar"
        (click)="edit.emit()"
      >
        <nz-icon nzType="edit" />
      </button>
      @if (active()) {
        <button
          nz-button
          nzType="text"
          nzDanger
          nz-tooltip
          nzTooltipTitle="Desactivar"
          aria-label="Desactivar"
          nz-popconfirm
          [nzPopconfirmTitle]="confirmation()"
          nzOkText="Desactivar"
          nzCancelText="Cancelar"
          (nzOnConfirm)="switchActive.emit()"
        >
          <nz-icon nzType="stop" />
        </button>
      } @else {
        <button
          nz-button
          nzType="text"
          class="activate"
          nz-tooltip
          nzTooltipTitle="Activar"
          aria-label="Activar"
          (click)="switchActive.emit()"
        >
          <nz-icon nzType="check-circle" />
        </button>
      }
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      gap: 0.25rem;
    }
    .activate {
      color: var(--ant-success-color, #52c41a);
    }
  `,
})
export class RowActions {
  /** Name of the record, for the confirmation. */
  readonly name = input.required<string>();
  readonly active = input.required<boolean>();
  /** What deactivating implies, added to the confirmation. */
  readonly warning = input('');
  readonly canEdit = input(true);
  readonly edit = output<void>();
  readonly switchActive = output<void>();

  protected readonly confirmation = computed(() =>
    `¿Desactivar «${this.name()}»? ${this.warning()}`.trim(),
  );
}
