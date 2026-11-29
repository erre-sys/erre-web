import { DatePipe } from '@angular/common';
import { Component, effect, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzDrawerModule } from 'ng-zorro-antd/drawer';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzTableModule } from 'ng-zorro-antd/table';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { Item, Yield } from '../../../api/generated/inventory';
import { ItemsApi } from '../../../api/inventory/items-api';
import { problemMessage } from '../../../api/problem';
import { applyServerErrors, controlError } from '../../../shared/forms/server-errors';
import { DIMENSION_BASE_LABEL } from '../labels';

const QUANTITY = /^\d{1,12}(\.\d{1,3})?$/;
const QUANTITY_MESSAGES = {
  required: 'Es obligatorio.',
  pattern: 'Un número mayor que cero, con hasta 3 decimales.',
  positive: 'Debe ser mayor que cero.',
};

/**
 * Yield history of an item (peeled onion: 91 %). The ADMIN records a new measurement: what was
 * weighed and the usable part. The newest becomes the current yield.
 */
@Component({
  selector: 'erre-yields-drawer',
  imports: [
    DatePipe,
    ReactiveFormsModule,
    NzDrawerModule,
    NzTableModule,
    NzFormModule,
    NzInputModule,
    NzButtonModule,
    NzAlertModule,
    NzTagModule,
  ],
  templateUrl: './yields-drawer.html',
})
export class YieldsDrawer {
  private readonly api = inject(ItemsApi);

  readonly item = input<Item | null>(null);
  readonly canEdit = input(false);
  /** Emitted after a measurement is recorded, so the list shows the new yield. */
  readonly recorded = output<void>();
  readonly closed = output<void>();

  protected readonly yields = signal<Yield[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly saving = signal(false);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    grossQuantity: ['', [Validators.required, Validators.pattern(QUANTITY), positive]],
    usableQuantity: ['', [Validators.required, Validators.pattern(QUANTITY), positive]],
    note: ['', Validators.maxLength(200)],
  });

  constructor() {
    effect(() => {
      const item = this.item();
      if (item) {
        this.form.reset();
        this.load(item.id);
      }
    });
  }

  protected unitLabel(): string {
    const item = this.item();
    return item ? DIMENSION_BASE_LABEL[item.dimension] : '';
  }

  protected message(field: 'grossQuantity' | 'usableQuantity' | 'note'): string {
    const control = this.form.controls[field];
    return control.touched || control.dirty
      ? controlError(this.form, field, {
          ...QUANTITY_MESSAGES,
          maxlength: 'Debe tener hasta 200 caracteres.',
        })
      : '';
  }

  protected record(): void {
    const item = this.item();
    if (!item) {
      return;
    }
    const value = this.form.getRawValue();
    if (Number(value.usableQuantity) > Number(value.grossQuantity)) {
      this.form.controls.usableQuantity.setErrors({
        server: 'No puede ser mayor que la cantidad bruta.',
      });
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.error.set('');
    this.api
      .recordYield(item.id, {
        grossQuantity: value.grossQuantity,
        usableQuantity: value.usableQuantity,
        ...(value.note.trim() ? { note: value.note.trim() } : {}),
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.form.reset();
          this.load(item.id);
          this.recorded.emit();
        },
        error: (error: unknown) => {
          this.saving.set(false);
          if (!applyServerErrors(this.form, error)) {
            this.error.set(problemMessage(error));
          }
        },
      });
  }

  private load(id: string): void {
    this.loading.set(true);
    this.api.yields(id).subscribe({
      next: (yields) => {
        this.yields.set(yields);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.error.set(problemMessage(error));
        this.loading.set(false);
      },
    });
  }
}

function positive(control: { value: string }) {
  return control.value && Number(control.value) <= 0 ? { positive: true } : null;
}
