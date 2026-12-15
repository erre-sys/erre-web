import { Component, effect, inject, input, signal } from '@angular/core';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzSpinModule } from 'ng-zorro-antd/spin';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { RecipeCost } from '../../api/generated/recipes';
import { problemMessage } from '../../api/problem';
import { RecipesApi } from '../../api/recipes/recipes-api';
import { SOURCE_LABELS } from './labels';

/** Money to the cent, to read a total: "24.262004" → "24.26". */
export function toCents(value: string): string {
  return (Math.round(Number(value) * 100) / 100).toFixed(2);
}

/**
 * The cost of a saved version of a recipe, worked out by the API from the costs of inventory: by
 * ingredient, labor, indirect costs, contingency, per portion and the minimum price. Only for who
 * sees costs; the API checks it again.
 */
@Component({
  selector: 'erre-recipe-cost-panel',
  imports: [NzAlertModule, NzSpinModule, NzTagModule],
  styleUrl: './recipe-cost-panel.scss',
  template: `
    <h2>Costo</h2>
    @if (stale()) {
      <nz-alert
        class="note"
        nzType="info"
        nzShowIcon
        nzMessage="Cambiaste la fórmula: guarda para recalcular el costo."
      />
    }
    @if (error()) {
      <nz-alert class="note" nzType="error" nzShowIcon [nzMessage]="error()" />
    }
    <nz-spin [nzSpinning]="loading()">
      @if (cost(); as current) {
        @if (!current.complete) {
          <nz-alert
            class="note"
            nzType="warning"
            nzShowIcon
            nzMessage="Hay ingredientes sin costo en inventario: cuentan como 0 hasta su primera compra."
          />
        }
        <dl class="summary">
          <dt>Costo por porción</dt>
          <dd class="big">$ {{ cents(current.costPerPortion) }}</dd>
          <dt>Precio mínimo</dt>
          <dd class="big">$ {{ current.minimumPrice }}</dd>
          <dt>Food cost objetivo</dt>
          <dd>{{ current.targetFoodCostPercent }} %</dd>
          <dt>Porciones</dt>
          <dd>{{ current.portions }}</dd>
        </dl>

        <table class="lines">
          <caption>
            Ingredientes ({{
              current.basis === 'WITH_VAT' ? 'con IVA' : 'sin IVA'
            }})
          </caption>
          <tbody>
            @for (line of current.lines; track $index) {
              <tr>
                <th scope="row">
                  {{ line.name }}
                  <span class="hint">{{ line.quantity.quantity }} {{ line.quantity.unit }}</span>
                  @if (line.source !== 'INVENTORY') {
                    <nz-tag [nzColor]="line.source === 'MISSING' ? 'red' : 'purple'">
                      {{ sources[line.source] }}
                    </nz-tag>
                  }
                </th>
                <td>$ {{ cents(line.cost) }}</td>
              </tr>
            }
          </tbody>
        </table>

        <dl class="totals">
          <dt>Ingredientes</dt>
          <dd>$ {{ cents(current.ingredients) }}</dd>
          <dt>Mano de obra</dt>
          <dd>$ {{ cents(current.labor) }}</dd>
          @for (item of current.indirect; track item.name) {
            <dt>{{ item.name }}</dt>
            <dd>$ {{ cents(item.amount) }}</dd>
          }
          <dt>Contingencia</dt>
          <dd>$ {{ cents(current.contingency) }}</dd>
          <dt class="strong">Total de la receta</dt>
          <dd class="strong">$ {{ cents(current.total) }}</dd>
        </dl>
      }
    </nz-spin>
  `,
})
export class RecipeCostPanel {
  private readonly api = inject(RecipesApi);

  readonly recipeId = input.required<string>();
  readonly version = input.required<number>();
  /** The formula on screen is not the one saved: the cost shown is of the saved one. */
  readonly stale = input(false);

  protected readonly cost = signal<RecipeCost | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly sources = SOURCE_LABELS;
  protected readonly cents = toCents;

  constructor() {
    effect(() => this.load(this.recipeId(), this.version()));
  }

  private load(recipeId: string, version: number): void {
    this.loading.set(true);
    this.error.set('');
    this.api.cost(recipeId, version).subscribe({
      next: (cost) => {
        this.loading.set(false);
        this.cost.set(cost);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.cost.set(null);
        this.error.set(problemMessage(error));
      },
    });
  }
}
