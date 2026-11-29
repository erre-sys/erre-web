import { Component, effect, inject, input, output, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { NzDrawerModule } from 'ng-zorro-antd/drawer';
import { NzTableModule } from 'ng-zorro-antd/table';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { Movement, StockEntry } from '../../../api/generated/inventory';
import { StockApi } from '../../../api/inventory/stock-api';
import { problemMessage } from '../../../api/problem';
import { MOVEMENT_LABELS } from '../labels';

/** How many movements the drawer shows: the newest ones. */
const LATEST = 100;

/** Kardex of an item: its latest movements, with the balance and the average after each one. */
@Component({
  selector: 'erre-kardex-drawer',
  imports: [DatePipe, NzDrawerModule, NzTableModule, NzTagModule],
  templateUrl: './kardex-drawer.html',
})
export class KardexDrawer {
  private readonly api = inject(StockApi);

  readonly entry = input<StockEntry | null>(null);
  readonly closed = output<void>();

  protected readonly movements = signal<Movement[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly latest = LATEST;

  constructor() {
    effect(() => {
      const entry = this.entry();
      if (entry) {
        this.load(entry.item.id);
      }
    });
  }

  protected label(movement: Movement): string {
    return MOVEMENT_LABELS[movement.type];
  }

  protected document(movement: Movement): string {
    const document = movement.document;
    if (!document) {
      return '';
    }
    return `${document.type === 'PURCHASE' ? 'Compra' : 'Producción'} ${document.number}`;
  }

  private load(itemId: string): void {
    this.loading.set(true);
    this.error.set('');
    this.api.movements(itemId, { size: LATEST }).subscribe({
      next: (page) => {
        this.movements.set(page.content);
        this.total.set(page.page.totalElements);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.error.set(problemMessage(error));
        this.loading.set(false);
      },
    });
  }
}
