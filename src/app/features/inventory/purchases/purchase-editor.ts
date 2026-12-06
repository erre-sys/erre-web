import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  FormArray,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
  AbstractControl,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzDescriptionsModule } from 'ng-zorro-antd/descriptions';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzModalModule } from 'ng-zorro-antd/modal';
import { NzPopconfirmModule } from 'ng-zorro-antd/popconfirm';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzTableModule } from 'ng-zorro-antd/table';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzTooltipModule } from 'ng-zorro-antd/tooltip';
import { Observable, map, startWith, switchMap } from 'rxjs';
import { Item, Purchase, PurchaseInput, Supplier, Unit } from '../../../api/generated/inventory';
import { ItemsApi } from '../../../api/inventory/items-api';
import { PurchasesApi } from '../../../api/inventory/purchases-api';
import { SuppliersApi } from '../../../api/inventory/suppliers-api';
import { UnitsApi } from '../../../api/inventory/units-api';
import { problemCode, problemMessage } from '../../../api/problem';
import { AuthService } from '../../../core/auth/auth.service';
import { applyServerErrors, controlError } from '../../../shared/forms/server-errors';
import { PurchasePayments } from './purchase-payments';
import { PURCHASE_PAYMENT, PURCHASE_STATUS, VAT_RATES } from '../labels';
import { day } from './purchases-page';

const QUANTITY = /^\d{1,12}(\.\d{1,3})?$/;
const MONEY = /^\d{1,10}(\.\d{1,4})?$/;
const VAT = /^\d{1,2}(\.\d{1,2})?$/;

const MESSAGES: Record<string, Record<string, string>> = {
  supplierId: { required: 'Es obligatorio.' },
  date: { required: 'Es obligatoria.' },
  invoiceNumber: { maxlength: 'Debe tener hasta 40 caracteres.' },
  notes: { maxlength: 'Debe tener hasta 500 caracteres.' },
  itemId: { required: 'Elige un ingrediente.' },
  unit: { required: 'Elige la unidad.' },
  quantity: {
    required: 'Es obligatoria.',
    pattern: 'Un número con hasta 3 decimales.',
    positive: 'Debe ser mayor que cero.',
  },
  bonusQuantity: { pattern: 'Un número con hasta 3 decimales.' },
  unitPrice: { required: 'Es obligatorio.', pattern: 'Un valor con hasta 4 decimales.' },
  vatRate: { required: 'Es obligatorio.', pattern: 'Un porcentaje menor que 100.' },
  expiryDate: { required: 'Este ingrediente se controla por vencimiento: escribe la fecha.' },
  lotCode: { maxlength: 'Debe tener hasta 40 caracteres.' },
};

/** Rounds half-up to cents, as the API does with the amounts of a line. */
function cents(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function positive(control: AbstractControl): { positive: true } | null {
  return control.value !== '' && Number(control.value) <= 0 ? { positive: true } : null;
}

/**
 * A purchase: a new one or a draft is edited here (header and lines, with live totals); a
 * confirmed or voided one is shown with the cost of each stock unit. Confirming puts the stock in;
 * voiding a confirmed purchase takes it back out.
 */
@Component({
  selector: 'erre-purchase-editor',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    PurchasePayments,
    NzAlertModule,
    NzButtonModule,
    NzDescriptionsModule,
    NzFormModule,
    NzIconModule,
    NzInputModule,
    NzModalModule,
    NzPopconfirmModule,
    NzSelectModule,
    NzTableModule,
    NzTagModule,
    NzTooltipModule,
  ],
  templateUrl: './purchase-editor.html',
  styleUrl: './purchase-editor.scss',
})
export class PurchaseEditor {
  private readonly api = inject(PurchasesApi);
  private readonly router = inject(Router);
  private readonly messages = inject(NzMessageService);
  private readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder).nonNullable;

  /** Route parameter: the purchase id, or nothing for a new one. */
  readonly id = input<string>();

  protected readonly purchase = signal<Purchase | null>(null);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly voidVisible = signal(false);
  protected readonly voidReason = this.fb.control('', [
    Validators.required,
    Validators.maxLength(200),
  ]);

  protected readonly suppliers = signal<Supplier[]>([]);
  protected readonly items = signal<Item[]>([]);
  protected readonly units = signal<Unit[]>([]);
  protected readonly vatRates = VAT_RATES;
  protected readonly day = day;

  protected readonly isAdmin = computed(() => this.auth.hasRole('ADMIN'));
  /** A new purchase or a draft, for the ADMIN. */
  protected readonly editable = computed(
    () => this.isAdmin() && (this.purchase() === null || this.purchase()?.status === 'DRAFT'),
  );
  protected readonly payment = computed(() => {
    const state = this.purchase()?.paymentStatus;
    return state ? PURCHASE_PAYMENT[state] : null;
  });
  protected readonly status = computed(() => {
    const purchase = this.purchase();
    return purchase ? PURCHASE_STATUS[purchase.status] : null;
  });

  protected readonly form = this.fb.group({
    supplierId: ['', Validators.required],
    date: [today(), Validators.required],
    invoiceNumber: ['', Validators.maxLength(40)],
    notes: ['', Validators.maxLength(500)],
    items: this.fb.array([this.line()]),
  });

  /** Totals of the form, recalculated as the user types (the API calculates them again). */
  protected readonly totals = toSignal(
    this.form.valueChanges.pipe(
      startWith(null),
      map(() => {
        let net = 0;
        let vat = 0;
        for (const line of this.lines.getRawValue()) {
          const lineNet = cents(Number(line['quantity'] || 0) * Number(line['unitPrice'] || 0));
          net += lineNet;
          vat += cents((lineNet * Number(line['vatRate'] || 0)) / 100);
        }
        return { net: cents(net), vat: cents(vat), total: cents(net + vat) };
      }),
    ),
    { initialValue: { net: 0, vat: 0, total: 0 } },
  );

  constructor() {
    inject(SuppliersApi)
      .list({ active: true, size: 100, sort: 'legalName,asc' })
      .subscribe({ next: (page) => this.suppliers.set(page.content) });
    inject(ItemsApi)
      .list({ active: true, kind: 'PURCHASED', size: 100, sort: 'name,asc' })
      .subscribe({ next: (page) => this.items.set(page.content) });
    inject(UnitsApi)
      .list({ active: true, size: 100, sort: 'code,asc' })
      .subscribe({ next: (page) => this.units.set(page.content) });
    effect(() => {
      const id = this.id();
      if (id) {
        this.load(id);
      }
    });
  }

  protected get lines(): FormArray<FormGroup> {
    return this.form.controls.items as unknown as FormArray<FormGroup>;
  }

  protected addLine(): void {
    this.lines.push(this.line());
  }

  protected removeLine(index: number): void {
    if (this.lines.length > 1) {
      this.lines.removeAt(index);
    }
  }

  /** Units of the dimension of the item chosen in the line. */
  protected unitsFor(index: number): Unit[] {
    const itemId = this.lines.at(index).controls['itemId'].value as string;
    const item = this.items().find((candidate) => candidate.id === itemId);
    return item ? this.units().filter((unit) => unit.dimension === item.dimension) : [];
  }

  /** When the item of a line changes, its unit starts as the stock unit of the item. */
  protected onItem(index: number, itemId: string): void {
    const item = this.items().find((candidate) => candidate.id === itemId);
    this.lines.at(index).controls['unit'].setValue(item?.stockUnit ?? '');
    this.lines.at(index).controls['expiryDate'].updateValueAndValidity();
  }

  /** The item of the line keeps its stock in lots: the line needs the expiry date. */
  protected tracksLots(index: number): boolean {
    return this.lotItem(this.lines.at(index).controls['itemId'].value as string);
  }

  /** Some line of the purchase shown has a lot. */
  protected readonly hasLots = computed(
    () => this.purchase()?.items.some((line) => line.expiryDate) ?? false,
  );

  private lotItem(itemId: string): boolean {
    return this.items().find((candidate) => candidate.id === itemId)?.tracksLots ?? false;
  }

  protected lineAmounts(index: number): { net: number; vat: number; total: number } {
    const line = this.lines.at(index).getRawValue();
    const net = cents(Number(line['quantity'] || 0) * Number(line['unitPrice'] || 0));
    const vat = cents((net * Number(line['vatRate'] || 0)) / 100);
    return { net, vat, total: cents(net + vat) };
  }

  protected message(control: AbstractControl | null, field: string): string {
    if (!control || !(control.touched || control.dirty) || !control.errors) {
      return '';
    }
    const errors = control.errors;
    if (typeof errors['server'] === 'string') {
      return errors['server'];
    }
    const key = Object.keys(errors).find((name) => name in (MESSAGES[field] ?? {}));
    return key ? MESSAGES[field][key] : '';
  }

  protected headerMessage(field: string): string {
    const control = this.form.get(field);
    return control?.touched || control?.dirty
      ? controlError(this.form, field, MESSAGES[field])
      : '';
  }

  /** Saves the draft and stays on it. */
  protected save(): void {
    this.persist().subscribe({
      next: (saved) => {
        this.messages.success(`Borrador ${saved.number} guardado.`);
        this.show(saved);
        void this.router.navigate(['/inventario/compras', saved.id], { replaceUrl: true });
      },
      error: (error: unknown) => this.failed(error),
    });
  }

  /** Saves the draft and confirms it: the stock enters. */
  protected confirm(): void {
    this.persist()
      .pipe(switchMap((saved) => this.api.confirm(saved.id)))
      .subscribe({
        next: (confirmed) => {
          this.messages.success(
            `Compra ${confirmed.number} confirmada: ya entró a las existencias.`,
          );
          this.show(confirmed);
          void this.router.navigate(['/inventario/compras', confirmed.id], { replaceUrl: true });
        },
        error: (error: unknown) => this.failed(error),
      });
  }

  protected voidIt(): void {
    const purchase = this.purchase();
    if (!purchase || this.voidReason.invalid) {
      this.voidReason.markAsTouched();
      return;
    }
    this.saving.set(true);
    this.api.void(purchase.id, this.voidReason.value.trim()).subscribe({
      next: (voided) => {
        this.saving.set(false);
        this.voidVisible.set(false);
        this.messages.success(`Compra ${voided.number} anulada.`);
        this.show(voided);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.voidVisible.set(false);
        this.error.set(problemMessage(error));
      },
    });
  }

  private persist(): Observable<Purchase> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return new Observable((subscriber) => subscriber.complete());
    }
    this.saving.set(true);
    this.error.set('');
    const body = this.body();
    const current = this.purchase();
    return (current ? this.api.replace(current.id, body) : this.api.create(body)).pipe(
      map((saved) => {
        this.saving.set(false);
        this.purchase.set(saved);
        return saved;
      }),
    );
  }

  private failed(error: unknown): void {
    this.saving.set(false);
    if (problemCode(error) === 'VALIDATION_FAILED' && applyServerErrors(this.form, error)) {
      return;
    }
    this.error.set(problemMessage(error));
  }

  private body(): PurchaseInput {
    const value = this.form.getRawValue();
    return {
      supplierId: value.supplierId,
      date: value.date,
      ...(value.invoiceNumber.trim() ? { invoiceNumber: value.invoiceNumber.trim() } : {}),
      ...(value.notes.trim() ? { notes: value.notes.trim() } : {}),
      items: this.lines.getRawValue().map((line) => ({
        itemId: line['itemId'],
        unit: line['unit'],
        quantity: line['quantity'],
        ...(line['bonusQuantity'] ? { bonusQuantity: line['bonusQuantity'] } : {}),
        unitPrice: line['unitPrice'],
        vatRate: line['vatRate'],
        ...(this.lotItem(line['itemId']) ? this.lotOf(line) : {}),
      })),
    };
  }

  /** Expiry and, if written, the code of the lot of a line. */
  private lotOf(line: Record<string, string>): { expiryDate: string; lotCode?: string } {
    const code = (line['lotCode'] ?? '').trim();
    return { expiryDate: line['expiryDate'], ...(code ? { lotCode: code } : {}) };
  }

  /** Reads the purchase again: a payment changed what is owed. */
  protected reload(): void {
    const current = this.purchase();
    if (current) {
      this.load(current.id);
    }
  }

  private load(id: string): void {
    this.loading.set(true);
    this.api.get(id).subscribe({
      next: (purchase) => {
        this.loading.set(false);
        this.show(purchase);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.error.set(problemMessage(error));
      },
    });
  }

  /** Shows a purchase: a draft fills the form; the others are read only. */
  private show(purchase: Purchase): void {
    this.purchase.set(purchase);
    this.form.patchValue({
      supplierId: purchase.supplier.id,
      date: purchase.date,
      invoiceNumber: purchase.invoiceNumber ?? '',
      notes: purchase.notes ?? '',
    });
    this.lines.clear();
    for (const line of purchase.items) {
      const group = this.line();
      group.patchValue({
        itemId: line.item.id,
        unit: line.unit,
        quantity: line.quantity,
        bonusQuantity: line.bonusQuantity === '0' ? '' : line.bonusQuantity,
        unitPrice: line.unitPrice,
        vatRate: line.vatRate,
        expiryDate: line.expiryDate ?? '',
        lotCode: line.lotCode ?? '',
      });
      this.lines.push(group);
    }
    this.form.markAsPristine();
  }

  private line(): FormGroup {
    return this.fb.group({
      itemId: ['', Validators.required],
      unit: ['', Validators.required],
      quantity: ['', [Validators.required, Validators.pattern(QUANTITY), positive]],
      bonusQuantity: ['', Validators.pattern(QUANTITY)],
      unitPrice: ['', [Validators.required, Validators.pattern(MONEY)]],
      vatRate: ['15', [Validators.required, Validators.pattern(VAT)]],
      expiryDate: [
        '',
        (control: AbstractControl<string>) =>
          !control.value && this.lotItem(control.parent?.get('itemId')?.value as string)
            ? { required: true }
            : null,
      ],
      lotCode: ['', Validators.maxLength(40)],
    });
  }
}

/** Today in the time zone of the browser, as yyyy-MM-dd. */
function today(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const date = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${date}`;
}
