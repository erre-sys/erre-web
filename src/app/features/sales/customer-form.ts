import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzSwitchModule } from 'ng-zorro-antd/switch';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzModalModule } from 'ng-zorro-antd/modal';
import { Customer } from '../../api/generated/sales';
import { problemMessage } from '../../api/problem';
import { CustomersApi } from '../../api/sales/customers-api';
import { applyServerErrors, controlMessage } from '../../shared/forms/server-errors';

const MESSAGES: Record<string, string> = {
  required: 'Es obligatorio.',
  maxlength: 'Es demasiado largo.',
  pattern: 'Formato no válido.',
};

/** Dialog to add a customer or change one. */
@Component({
  selector: 'erre-customer-form',
  imports: [
    ReactiveFormsModule,
    NzModalModule,
    NzFormModule,
    NzInputModule,
    NzAlertModule,
    NzSwitchModule,
  ],
  template: `
    <nz-modal
      [nzVisible]="visible()"
      [nzTitle]="editing() ? 'Editar cliente' : 'Nuevo cliente'"
      [nzOkText]="editing() ? 'Guardar' : 'Crear'"
      nzCancelText="Cancelar"
      [nzOkLoading]="saving()"
      (nzOnOk)="submit()"
      (nzOnCancel)="closed.emit()"
    >
      <ng-container *nzModalContent>
        @if (error()) {
          <nz-alert class="form-alert" nzType="error" nzShowIcon [nzMessage]="error()" />
        }
        <form nz-form nzLayout="vertical" [formGroup]="form" (ngSubmit)="submit()">
          <nz-form-item>
            <nz-form-label nzRequired nzFor="customer-name">Nombre</nz-form-label>
            <nz-form-control
              [nzValidateStatus]="message('name') ? 'error' : ''"
              [nzErrorTip]="message('name')"
            >
              <input nz-input id="customer-name" formControlName="name" autocomplete="off" />
            </nz-form-control>
          </nz-form-item>
          <nz-form-item>
            <nz-form-label nzFor="customer-phone">WhatsApp o teléfono</nz-form-label>
            <nz-form-control
              [nzValidateStatus]="message('phone') ? 'error' : ''"
              [nzErrorTip]="message('phone') || 'Solo números, de 7 a 15, con un + opcional.'"
            >
              <input nz-input id="customer-phone" formControlName="phone" inputmode="tel" />
            </nz-form-control>
          </nz-form-item>
          <nz-form-item>
            <nz-form-label nzFor="customer-document">Cédula o RUC</nz-form-label>
            <nz-form-control
              [nzValidateStatus]="message('document') ? 'error' : ''"
              [nzErrorTip]="message('document') || 'Cédula de 10 números o RUC de 13.'"
            >
              <input
                nz-input
                id="customer-document"
                formControlName="document"
                inputmode="numeric"
              />
            </nz-form-control>
          </nz-form-item>
          <nz-form-item>
            <nz-form-label nzFor="customer-note">Nota</nz-form-label>
            <nz-form-control
              [nzValidateStatus]="message('note') ? 'error' : ''"
              [nzErrorTip]="message('note')"
            >
              <input nz-input id="customer-note" formControlName="note" />
            </nz-form-control>
          </nz-form-item>
          @if (editing()) {
            <nz-switch nzSize="small" id="customer-active" formControlName="active" />
            <label for="customer-active">Activo</label>
          }
        </form>
      </ng-container>
    </nz-modal>
  `,
})
export class CustomerForm {
  private readonly api = inject(CustomersApi);

  /** The customer to change; null to add one. */
  readonly customer = input<Customer | null>(null);
  readonly visible = input(false);
  readonly saved = output<Customer>();
  readonly closed = output<void>();

  protected readonly editing = computed(() => this.customer() !== null);
  protected readonly saving = signal(false);
  protected readonly error = signal('');

  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(80)]],
    phone: ['', Validators.pattern(/^\+?[0-9]{7,15}$/)],
    document: ['', Validators.pattern(/^[0-9]{10}([0-9]{3})?$/)],
    note: ['', Validators.maxLength(200)],
    active: [true],
  });

  constructor() {
    effect(() => {
      if (!this.visible()) {
        return;
      }
      const customer = this.customer();
      this.error.set('');
      this.form.reset({
        name: customer?.name ?? '',
        phone: customer?.phone ?? '',
        document: customer?.document ?? '',
        note: customer?.note ?? '',
        active: customer?.active ?? true,
      });
    });
  }

  protected message(field: string): string {
    return controlMessage(this.form.get(field), MESSAGES);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const body = {
      name: value.name.trim(),
      phone: value.phone.trim() || null,
      document: value.document.trim() || null,
      note: value.note.trim() || null,
      active: value.active,
    };
    const customer = this.customer();
    const request = customer ? this.api.update(customer.id, body) : this.api.create(body);
    this.saving.set(true);
    this.error.set('');
    request.subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.saved.emit(saved);
      },
      error: (error) => {
        this.saving.set(false);
        if (!applyServerErrors(this.form, error)) {
          this.error.set(problemMessage(error));
        }
      },
    });
  }
}
