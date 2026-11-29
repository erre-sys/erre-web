import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzModalModule } from 'ng-zorro-antd/modal';
import { NzRadioModule } from 'ng-zorro-antd/radio';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { Observable } from 'rxjs';
import { Movement, StockEntry, Unit } from '../../../api/generated/inventory';
import { StockApi } from '../../../api/inventory/stock-api';
import { problemMessage } from '../../../api/problem';
import { applyServerErrors, controlError } from '../../../shared/forms/server-errors';

/** An exit (consumption or waste) or an adjustment to a physical count. */
export type StockMoveKind = 'output' | 'adjustment';

const QUANTITY = /^\d{1,12}(\.\d{1,3})?$/;

const MESSAGES: Record<string, Record<string, string>> = {
  quantity: { required: 'Es obligatoria.', pattern: 'Un número con hasta 3 decimales.' },
  unit: { required: 'Elige la unidad.' },
  note: { required: 'Escribe el motivo.', maxlength: 'Debe tener hasta 200 caracteres.' },
};

/**
 * Dialog to take stock out of an item (at its average cost; waste needs a reason) or to set it to
 * a physical count (the difference enters or leaves, with a reason). The API refuses an exit that
 * would leave the stock below zero.
 */
@Component({
  selector: 'erre-stock-move-form',
  imports: [
    ReactiveFormsModule,
    NzAlertModule,
    NzFormModule,
    NzInputModule,
    NzModalModule,
    NzRadioModule,
    NzSelectModule,
  ],
  templateUrl: './stock-move-form.html',
})
export class StockMoveForm {
  private readonly api = inject(StockApi);
  private readonly messages = inject(NzMessageService);

  readonly entry = input<StockEntry | null>(null);
  readonly kind = input<StockMoveKind>('output');
  /** Active units; only the ones of the dimension of the item are offered. */
  readonly units = input<Unit[]>([]);
  readonly moved = output<Movement>();
  readonly closed = output<void>();

  protected readonly saving = signal(false);
  protected readonly error = signal('');

  protected readonly form = inject(FormBuilder).nonNullable.group({
    reason: ['CONSUMPTION' as 'CONSUMPTION' | 'WASTE'],
    quantity: ['', [Validators.required, Validators.pattern(QUANTITY)]],
    unit: ['', Validators.required],
    note: ['', Validators.maxLength(200)],
  });

  private readonly reason = toSignal(this.form.controls.reason.valueChanges, {
    initialValue: 'CONSUMPTION' as const,
  });

  protected readonly title = computed(() =>
    this.kind() === 'output' ? 'Salida o merma' : 'Ajustar a un conteo',
  );
  protected readonly unitOptions = computed(() => {
    const entry = this.entry();
    return entry ? this.units().filter((unit) => unit.dimension === entry.dimension) : [];
  });
  /** Waste and adjustments need the reason. */
  protected readonly noteRequired = computed(
    () => this.kind() === 'adjustment' || this.reason() === 'WASTE',
  );

  constructor() {
    effect(() => {
      const entry = this.entry();
      if (!entry) {
        return;
      }
      this.error.set('');
      this.form.reset({ reason: 'CONSUMPTION', quantity: '', unit: entry.stockUnit, note: '' });
    });
  }

  protected message(field: string): string {
    const control = this.form.get(field);
    if (field === 'note' && this.noteRequired() && (control?.touched || control?.dirty)) {
      if (!control?.value.trim()) {
        return MESSAGES['note']['required'];
      }
    }
    return control?.touched || control?.dirty
      ? controlError(this.form, field, MESSAGES[field])
      : '';
  }

  protected submit(): void {
    const entry = this.entry();
    const value = this.form.getRawValue();
    const note = value.note.trim();
    if (!entry || this.form.invalid || (this.noteRequired() && !note)) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.error.set('');
    const request: Observable<Movement> =
      this.kind() === 'output'
        ? this.api.output({
            itemId: entry.item.id,
            reason: value.reason,
            quantity: value.quantity,
            unit: value.unit,
            ...(note ? { note } : {}),
          })
        : this.api.adjust({
            itemId: entry.item.id,
            countedQuantity: value.quantity,
            unit: value.unit,
            note,
          });
    request.subscribe({
      next: (movement) => {
        this.saving.set(false);
        this.messages.success(
          `Listo: ahora hay ${movement.balance} ${entry.stockUnit} de «${entry.item.name}».`,
        );
        this.moved.emit(movement);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        if (!applyServerErrors(this.form, error, { countedQuantity: 'quantity' })) {
          this.error.set(problemMessage(error));
        }
      },
    });
  }
}
