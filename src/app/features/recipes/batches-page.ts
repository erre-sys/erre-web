import { DatePipe } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzTooltipModule } from 'ng-zorro-antd/tooltip';
import { Subscription, interval, take } from 'rxjs';
import { Batch, BatchStatus } from '../../api/generated/recipes';
import { BatchQuery, BatchesApi } from '../../api/recipes/batches-api';
import { AuthService } from '../../core/auth/auth.service';
import { CellDef, Column, DataTable } from '../../shared/list/data-table';
import { pagedList } from '../../shared/list/paged-list';
import { BatchForm } from './batch-form';
import { BATCH_STATUSES, BATCH_STATUS_COLORS, BATCH_STATUS_LABELS } from './labels';

/** The id of a recipe, as the API gives it: anything else in the address is ignored. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** How often, and how many times, the page asks again while inventory answers a batch. */
const WATCH_EVERY = 3_000;
const WATCH_TIMES = 10;

/**
 * Batches (tandas): every time a recipe made in batches is cooked. Inventory takes what it uses and
 * adds the portions, or rejects it with the reason. The ADMIN registers them; everyone sees them;
 * the unit cost, who sees costs.
 */
@Component({
  selector: 'erre-batches-page',
  imports: [
    FormsModule,
    RouterLink,
    DataTable,
    CellDef,
    BatchForm,
    NzButtonModule,
    NzIconModule,
    NzSelectModule,
    NzTagModule,
    NzTooltipModule,
  ],
  providers: [DatePipe],
  templateUrl: './batches-page.html',
})
export class BatchesPage {
  private readonly api = inject(BatchesApi);
  private readonly auth = inject(AuthService);
  private readonly messages = inject(NzMessageService);
  private readonly dates = inject(DatePipe);
  private readonly destroyRef = inject(DestroyRef);
  private watching?: Subscription;

  protected readonly canRegister = computed(() => this.auth.hasRole('ADMIN'));
  protected readonly seesCosts = computed(
    () => this.auth.hasRole('ADMIN') || this.auth.hasRole('CAJERO'),
  );
  protected readonly statuses = BATCH_STATUSES;
  protected readonly statusLabels = BATCH_STATUS_LABELS;

  protected readonly formVisible = signal(false);
  /** The recipe the dialog starts with, when coming from a recipe. */
  protected readonly formRecipe = signal<string | null>(null);
  protected status: BatchStatus | null = null;

  protected readonly list = pagedList((query: BatchQuery) => this.api.list(query), {}, []);

  protected readonly columns = computed<Column<Batch>[]>(() => [
    {
      key: 'createdAt',
      title: 'Fecha',
      value: (batch) => this.dates.transform(batch.createdAt, 'dd/MM/yyyy HH:mm'),
    },
    { key: 'recipeName', title: 'Receta' },
    {
      key: 'quantity',
      title: 'Cantidad',
      align: 'right',
      value: (batch) => `${batch.quantity.quantity} ${batch.quantity.unit}`,
    },
    { key: 'status', title: 'Estado' },
    { key: 'answer', title: 'Respuesta de inventario' },
    ...(this.seesCosts()
      ? [
          {
            key: 'unitCost',
            title: 'Costo unitario',
            align: 'right' as const,
            value: (batch: Batch) =>
              batch.answer?.unitCost ? `$ ${batch.answer.unitCost} / ${batch.quantity.unit}` : '—',
          },
        ]
      : []),
    { key: 'createdBy', title: 'Por' },
  ]);

  protected readonly id = (batch: Batch) => batch.id;
  protected readonly statusLabel = (batch: Batch) => BATCH_STATUS_LABELS[batch.status];
  protected readonly statusColor = (batch: Batch) => BATCH_STATUS_COLORS[batch.status];

  constructor() {
    const query = inject(ActivatedRoute).snapshot.queryParamMap;
    // From the bell: the batches rejected or without an answer
    const status = query.get('estado');
    if (status && (BATCH_STATUSES as string[]).includes(status)) {
      this.status = status as BatchStatus;
      this.list.filter({ status: this.status });
    }
    // From a recipe: the dialog opens with it
    const recipe = query.get('nueva');
    if (recipe && UUID.test(recipe) && this.canRegister()) {
      this.open(recipe);
    }
  }

  protected open(recipeId: string | null = null): void {
    this.formRecipe.set(recipeId);
    this.formVisible.set(true);
  }

  protected onRegistered(batch: Batch): void {
    this.formVisible.set(false);
    this.messages.success(
      `Tanda de «${batch.recipeName}» enviada a inventario. Su estado se actualiza en unos segundos.`,
    );
    this.list.reload();
    this.watch();
  }

  /** Inventory answers in a moment: the page asks again a few times while a batch waits. */
  private watch(): void {
    this.watching?.unsubscribe();
    this.watching = interval(WATCH_EVERY)
      .pipe(take(WATCH_TIMES), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (this.list.rows().some((batch) => batch.status === 'PENDING')) {
          this.list.reload();
        } else {
          this.watching?.unsubscribe();
        }
      });
  }
}
