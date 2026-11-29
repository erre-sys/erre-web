import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzModalModule } from 'ng-zorro-antd/modal';
import { NzSelectModule } from 'ng-zorro-antd/select';
import {
  IdentificationType,
  Supplier,
  SupplierCreate,
  SupplierPatch,
} from '../../../api/generated/inventory';
import { SuppliersApi } from '../../../api/inventory/suppliers-api';
import { problemCode, problemMessage } from '../../../api/problem';
import { applyServerErrors, controlError } from '../../../shared/forms/server-errors';
import { IDENTIFICATION_FORMAT, IDENTIFICATION_LABELS, IDENTIFICATION_TYPES } from '../labels';

const PHONE = /^\+?[0-9 ()-]{6,20}$/;

/** Optional texts: an emptied one is removed (sent as null when editing). */
const OPTIONAL = ['tradeName', 'contactName', 'phone', 'email', 'address', 'notes'] as const;
type OptionalField = (typeof OPTIONAL)[number];

const MESSAGES: Record<string, Record<string, string>> = {
  identificationType: { required: 'Es obligatorio.' },
  identificationNumber: { required: 'Es obligatorio.', format: '' },
  legalName: { required: 'Es obligatorio.', maxlength: 'Debe tener hasta 120 caracteres.' },
  tradeName: { maxlength: 'Debe tener hasta 120 caracteres.' },
  contactName: { maxlength: 'Debe tener hasta 80 caracteres.' },
  phone: { pattern: 'Usa de 6 a 20 dígitos, espacios o los signos + ( ) -.' },
  email: { email: 'Debe ser un correo válido.', maxlength: 'Debe tener hasta 120 caracteres.' },
  address: { maxlength: 'Debe tener hasta 200 caracteres.' },
  creditDays: {
    required: 'Es obligatorio (0 = contado).',
    min: 'Debe estar entre 0 y 365.',
    max: 'Debe estar entre 0 y 365.',
    pattern: 'Un número entero de días.',
  },
  notes: { maxlength: 'Debe tener hasta 500 caracteres.' },
};

/** Dialog to create or change a supplier. Every field can change, including the identification. */
@Component({
  selector: 'erre-supplier-form',
  imports: [
    ReactiveFormsModule,
    NzModalModule,
    NzFormModule,
    NzInputModule,
    NzSelectModule,
    NzAlertModule,
  ],
  templateUrl: './supplier-form.html',
})
export class SupplierForm {
  private readonly api = inject(SuppliersApi);

  readonly supplier = input<Supplier | null>(null);
  readonly visible = input(false);
  readonly saved = output<Supplier>();
  readonly closed = output<void>();

  protected readonly editing = computed(() => this.supplier() !== null);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly types = IDENTIFICATION_TYPES;
  protected readonly typeLabels = IDENTIFICATION_LABELS;

  protected readonly form = inject(FormBuilder).nonNullable.group({
    identificationType: ['RUC' as IdentificationType, Validators.required],
    identificationNumber: [
      '',
      [Validators.required, (control: AbstractControl) => this.format(control)],
    ],
    legalName: ['', [Validators.required, Validators.maxLength(120)]],
    tradeName: ['', Validators.maxLength(120)],
    contactName: ['', Validators.maxLength(80)],
    phone: ['', Validators.pattern(PHONE)],
    email: ['', [Validators.email, Validators.maxLength(120)]],
    address: ['', Validators.maxLength(200)],
    creditDays: [
      '0',
      [Validators.required, Validators.pattern(/^\d+$/), Validators.min(0), Validators.max(365)],
    ],
    notes: ['', Validators.maxLength(500)],
  });

  private readonly type = toSignal(this.form.controls.identificationType.valueChanges, {
    initialValue: 'RUC' as IdentificationType,
  });

  /** What the number of the chosen type must look like. */
  protected readonly numberHint = computed(() => IDENTIFICATION_FORMAT[this.type()].hint);

  constructor() {
    effect(() => {
      if (!this.visible()) {
        return;
      }
      const supplier = this.supplier();
      this.error.set('');
      this.form.reset({
        identificationType: supplier?.identificationType ?? 'RUC',
        identificationNumber: supplier?.identificationNumber ?? '',
        legalName: supplier?.legalName ?? '',
        tradeName: supplier?.tradeName ?? '',
        contactName: supplier?.contactName ?? '',
        phone: supplier?.phone ?? '',
        email: supplier?.email ?? '',
        address: supplier?.address ?? '',
        creditDays: String(supplier?.creditDays ?? 0),
        notes: supplier?.notes ?? '',
      });
    });
    // The number is checked against the type: changing the type checks it again
    this.form.controls.identificationType.valueChanges.subscribe(() =>
      this.form.controls.identificationNumber.updateValueAndValidity(),
    );
  }

  protected message(field: string): string {
    const control = this.form.get(field);
    if (!(control?.touched || control?.dirty)) {
      return '';
    }
    if (field === 'identificationNumber' && control.errors?.['format']) {
      return `Para ${this.typeLabels[this.form.controls.identificationType.value]}: ${this.numberHint()}`;
    }
    return controlError(this.form, field, MESSAGES[field]);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const supplier = this.supplier();
    const patch = supplier ? this.changes(supplier) : null;
    if (supplier && patch && Object.keys(patch).length === 0) {
      // Nothing changed: the API rejects an empty patch, so there is nothing to send
      this.closed.emit();
      return;
    }
    this.saving.set(true);
    this.error.set('');
    const request =
      supplier && patch ? this.api.update(supplier.id, patch) : this.api.create(this.newSupplier());
    request.subscribe({
      next: (result) => {
        this.saving.set(false);
        this.saved.emit(result);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        if (problemCode(error) === 'SUPPLIER_ALREADY_EXISTS') {
          this.form.controls.identificationNumber.setErrors({ server: problemMessage(error) });
        } else if (!applyServerErrors(this.form, error)) {
          this.error.set(problemMessage(error));
        }
      },
    });
  }

  /** Validator: the number has the format of the chosen type (not the check digit). */
  private format(control: AbstractControl): { format: true } | null {
    const value = String(control.value ?? '').trim();
    const type = (control.parent?.get('identificationType')?.value ?? 'RUC') as IdentificationType;
    return value && !IDENTIFICATION_FORMAT[type].pattern.test(value) ? { format: true } : null;
  }

  private text(field: OptionalField | 'legalName' | 'identificationNumber'): string {
    return this.form.controls[field].value.trim();
  }

  private newSupplier(): SupplierCreate {
    const value = this.form.getRawValue();
    const created: SupplierCreate = {
      identificationType: value.identificationType,
      identificationNumber: this.text('identificationNumber'),
      legalName: this.text('legalName'),
      creditDays: Number(value.creditDays),
    };
    for (const field of OPTIONAL) {
      const text = this.text(field);
      if (text) {
        created[field] = text;
      }
    }
    return created;
  }

  /** Merge patch with only what changed; an emptied optional text is sent as null. */
  private changes(supplier: Supplier): SupplierPatch {
    const value = this.form.getRawValue();
    const patch: SupplierPatch = {};
    const number = this.text('identificationNumber');
    if (
      value.identificationType !== supplier.identificationType ||
      number.toUpperCase() !== supplier.identificationNumber.toUpperCase()
    ) {
      patch.identificationType = value.identificationType;
      patch.identificationNumber = number;
    }
    if (this.text('legalName') !== supplier.legalName) {
      patch.legalName = this.text('legalName');
    }
    for (const field of OPTIONAL) {
      const text = this.text(field) || null;
      if (text !== (supplier[field] ?? null)) {
        patch[field] = text;
      }
    }
    if (Number(value.creditDays) !== supplier.creditDays) {
      patch.creditDays = Number(value.creditDays);
    }
    return patch;
  }
}
