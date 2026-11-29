import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzModalModule } from 'ng-zorro-antd/modal';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { Dimension, Unit } from '../../../api/generated/inventory';
import { UnitsApi } from '../../../api/inventory/units-api';
import { problemCode, problemMessage } from '../../../api/problem';
import { applyServerErrors, controlError } from '../../../shared/forms/server-errors';
import { DIMENSION_BASE, DIMENSION_LABELS, DIMENSIONS } from '../labels';

/** Formats from the contract, checked here too so the user sees the error before sending. */
const CODE = /^[a-z0-9][a-z0-9_-]{0,19}$/;
const BASE_FACTOR = /^\d{1,12}(\.\d{1,6})?$/;

const EXAMPLES: Record<Dimension, string> = {
  MASS: 'saco de 50 kg → 50000',
  VOLUME: 'galón → 3785.41',
  COUNT: 'cubeta de 30 huevos → 30',
};

const MESSAGES: Record<string, Record<string, string>> = {
  code: {
    required: 'Es obligatorio.',
    pattern: 'De 1 a 20 caracteres: minúsculas, números, guion o guion bajo.',
  },
  name: { required: 'Es obligatorio.', maxlength: 'Debe tener hasta 60 caracteres.' },
  dimension: { required: 'Es obligatorio.' },
  baseFactor: {
    required: 'Es obligatorio.',
    pattern: 'Un número mayor que cero, con hasta 6 decimales.',
    positive: 'Debe ser mayor que cero.',
  },
};

/**
 * Dialog to create a unit or rename one. A unit never changes its code, dimension or factor, so
 * when editing only the name is editable.
 */
@Component({
  selector: 'erre-unit-form',
  imports: [
    ReactiveFormsModule,
    NzModalModule,
    NzFormModule,
    NzInputModule,
    NzSelectModule,
    NzButtonModule,
    NzAlertModule,
  ],
  templateUrl: './unit-form.html',
})
export class UnitForm {
  private readonly api = inject(UnitsApi);

  /** Unit to edit; null to create one. */
  readonly unit = input<Unit | null>(null);
  readonly visible = input(false);
  readonly saved = output<Unit>();
  readonly closed = output<void>();

  protected readonly editing = computed(() => this.unit() !== null);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly dimensions = DIMENSIONS;
  protected readonly labels = DIMENSION_LABELS;
  protected readonly base = DIMENSION_BASE;

  protected readonly form = inject(FormBuilder).nonNullable.group({
    code: ['', [Validators.required, Validators.pattern(CODE)]],
    name: ['', [Validators.required, Validators.maxLength(60)]],
    dimension: ['' as Dimension | '', Validators.required],
    baseFactor: [
      '',
      [
        Validators.required,
        Validators.pattern(BASE_FACTOR),
        (control: { value: string }) =>
          control.value && Number(control.value) <= 0 ? { positive: true } : null,
      ],
    ],
  });

  constructor() {
    // Reset the form each time the dialog opens
    effect(() => {
      if (!this.visible()) {
        return;
      }
      const unit = this.unit();
      this.error.set('');
      this.form.reset({
        code: unit?.code ?? '',
        name: unit?.name ?? '',
        dimension: unit?.dimension ?? '',
        baseFactor: unit?.baseFactor ?? '',
      });
      for (const field of ['code', 'dimension', 'baseFactor'] as const) {
        if (unit) {
          this.form.controls[field].disable();
        } else {
          this.form.controls[field].enable();
        }
      }
    });
  }

  protected factorHint(): string {
    const dimension = this.form.controls.dimension.value;
    return dimension
      ? `Cuántos ${this.base[dimension]} tiene una unidad. Ej.: ${EXAMPLES[dimension]}`
      : 'Cuántas unidades base (g, ml o unidad) tiene';
  }

  protected message(field: string): string {
    const control = this.form.get(field);
    return control?.touched || control?.dirty
      ? controlError(this.form, field, MESSAGES[field])
      : '';
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.error.set('');
    const value = this.form.getRawValue();
    const unit = this.unit();
    const request = unit
      ? this.api.update(unit.code, { name: value.name.trim() })
      : this.api.create({
          code: value.code,
          name: value.name.trim(),
          dimension: value.dimension as Dimension,
          baseFactor: value.baseFactor,
        });
    request.subscribe({
      next: (result) => {
        this.saving.set(false);
        this.saved.emit(result);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        if (problemCode(error) === 'UNIT_ALREADY_EXISTS') {
          this.form.controls.code.setErrors({ server: problemMessage(error) });
          return;
        }
        if (!applyServerErrors(this.form, error)) {
          this.error.set(problemMessage(error));
        }
      },
    });
  }
}
