import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzRadioModule } from 'ng-zorro-antd/radio';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzSpinModule } from 'ng-zorro-antd/spin';
import { NzSwitchModule } from 'ng-zorro-antd/switch';
import { NzTooltipModule } from 'ng-zorro-antd/tooltip';
import { CostSettings, MealTime } from '../../../api/generated/recipes';
import { EventReplaysApi } from '../../../api/inventory/event-replays-api';
import { problemCode, problemMessage } from '../../../api/problem';
import { RecipeLookupsApi } from '../../../api/recipes/recipe-lookups-api';
import { RecipeReplaysApi } from '../../../api/recipes/recipe-replays-api';
import { RecipeSettingsApi } from '../../../api/recipes/recipe-settings-api';
import { applyServerErrors, controlMessage } from '../../../shared/forms/server-errors';
import {
  INDIRECT_COSTS_MAX,
  INDIRECT_NAME_MAX,
  costingBody,
  costingForm,
  indirectForm,
  repeatedNames,
} from './costing-form';

const MESSAGES: Record<string, string> = {
  required: 'Es obligatorio.',
  pattern: 'Revisa el número: hasta 6 decimales, o un porcentaje de 0 a 100.',
  overZero: 'Debe ser mayor que cero.',
  maxlength: 'Es demasiado largo.',
  repeated: 'Ya hay otro costo con ese nombre.',
};

/** Limit of the API for the name of an "aplica para". */
export const MEAL_TIME_NAME_MAX = 40;

/**
 * Settings of costing: how much a minute of work costs, the contingency, the target food cost,
 * whether costs carry VAT, and the indirect costs (container, gas, waste). Also the "aplica para"
 * of the recipes. Only the ADMIN sees this screen; the API checks it again.
 */
@Component({
  selector: 'erre-costing-page',
  imports: [
    FormsModule,
    ReactiveFormsModule,
    NzAlertModule,
    NzButtonModule,
    NzFormModule,
    NzIconModule,
    NzInputModule,
    NzRadioModule,
    NzSelectModule,
    NzSpinModule,
    NzSwitchModule,
    NzTooltipModule,
  ],
  providers: [DatePipe],
  templateUrl: './costing-page.html',
  styleUrl: './costing-page.scss',
})
export class CostingPage {
  private readonly settingsApi = inject(RecipeSettingsApi);
  private readonly lookups = inject(RecipeLookupsApi);
  private readonly replays = inject(EventReplaysApi);
  private readonly recipeReplays = inject(RecipeReplaysApi);
  private readonly messages = inject(NzMessageService);
  private readonly dates = inject(DatePipe);
  private readonly fb = inject(FormBuilder);

  protected readonly form = costingForm(this.fb);
  protected readonly indirect = this.form.controls.indirectCosts;
  protected readonly indirectMax = INDIRECT_COSTS_MAX;
  protected readonly nameMax = INDIRECT_NAME_MAX;
  protected readonly mealTimeNameMax = MEAL_TIME_NAME_MAX;

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly lastChange = signal('');

  protected readonly replaying = signal(false);
  protected readonly replayingRecipes = signal(false);
  protected readonly mealTimes = signal<MealTime[]>([]);
  protected readonly mealTimeError = signal('');
  protected readonly newMealTime = this.fb.nonNullable.control('', [
    Validators.required,
    Validators.maxLength(MEAL_TIME_NAME_MAX),
  ]);

  constructor() {
    this.settingsApi.costSettings().subscribe({
      next: (settings) => this.show(settings),
      error: (error: unknown) => {
        this.loading.set(false);
        this.error.set(problemMessage(error));
      },
    });
    this.loadMealTimes();
  }

  // --- Costing -------------------------------------------------------------------------------

  protected addIndirect(): void {
    this.indirect.push(indirectForm(this.fb));
    this.indirect.markAsDirty();
  }

  protected removeIndirect(index: number): void {
    this.indirect.removeAt(index);
    this.indirect.markAsDirty();
  }

  protected save(): void {
    this.markRepeated();
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.error.set('');
    this.settingsApi.replaceCostSettings(costingBody(this.form)).subscribe({
      next: (settings) => {
        this.saving.set(false);
        this.messages.success('Costeo guardado. Las recetas ya se calculan con estos valores.');
        this.show(settings);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        if (problemCode(error) === 'VALIDATION_FAILED' && applyServerErrors(this.form, error)) {
          return;
        }
        this.error.set(problemMessage(error));
      },
    });
  }

  protected message(control: AbstractControl | null): string {
    return controlMessage(control, MESSAGES);
  }

  /** Marks the indirect costs that repeat a name, before the API says it. */
  private markRepeated(): void {
    const names = this.indirect.controls.map((cost) => cost.controls.name.value);
    const repeated = new Set(repeatedNames(names));
    this.indirect.controls.forEach((cost, index) => {
      const name = cost.controls.name;
      if (repeated.has(index)) {
        name.setErrors({ ...name.errors, repeated: true });
        name.markAsTouched();
      }
    });
  }

  private show(settings: CostSettings): void {
    this.loading.set(false);
    this.indirect.clear();
    for (const cost of settings.indirectCosts) {
      this.indirect.push(indirectForm(this.fb, cost));
    }
    this.form.reset({
      costPerMinute: settings.costPerMinute,
      contingencyPercent: settings.contingencyPercent,
      targetFoodCostPercent: settings.targetFoodCostPercent,
      costBasis: settings.costBasis,
    });
    this.lastChange.set(
      settings.updatedBy && settings.updatedAt
        ? `Último cambio: ${settings.updatedBy}, ${this.dates.transform(settings.updatedAt, 'dd/MM/yyyy HH:mm')}.`
        : 'Todavía con los valores de inicio: sin mano de obra, sin contingencia y objetivo de 30 %.',
    );
  }

  // --- Copy of inventory ---------------------------------------------------------------------

  /**
   * Recipes keeps a copy of the units, ingredients and costs of inventory, which arrives by events.
   * This asks inventory to send everything again: the first time, or if something did not arrive.
   */
  protected replay(): void {
    this.replaying.set(true);
    this.replays.replay().subscribe({
      next: (sent) => {
        this.replaying.set(false);
        this.messages.success(
          `Inventario envió ${sent.units} unidades, ${sent.items} ingredientes y ${sent.costs} costos. Llegan a recetas en unos segundos.`,
        );
      },
      error: (error: unknown) => {
        this.replaying.set(false);
        this.messages.error(problemMessage(error));
      },
    });
  }

  /** The catalog keeps a copy of the recipes: this sends every one again, with its cost. */
  protected replayRecipes(): void {
    this.replayingRecipes.set(true);
    this.recipeReplays.replay().subscribe({
      next: (sent) => {
        this.replayingRecipes.set(false);
        this.messages.success(
          `Recetas envió ${sent.recipes} recetas. Llegan al catálogo en unos segundos.`,
        );
      },
      error: (error: unknown) => {
        this.replayingRecipes.set(false);
        this.messages.error(problemMessage(error));
      },
    });
  }

  // --- "Aplica para" -------------------------------------------------------------------------

  protected addMealTime(): void {
    if (this.newMealTime.invalid) {
      this.newMealTime.markAsTouched();
      return;
    }
    this.settingsApi.createMealTime({ name: this.newMealTime.value.trim() }).subscribe({
      next: (created) => {
        this.newMealTime.reset();
        this.messages.success(`«${created.name}» agregado.`);
        this.loadMealTimes();
      },
      error: (error: unknown) => this.mealTimeError.set(problemMessage(error)),
    });
  }

  protected rename(mealTime: MealTime, name: string): void {
    const trimmed = name.trim();
    if (!trimmed || trimmed === mealTime.name) {
      return;
    }
    this.changeMealTime(mealTime, { name: trimmed });
  }

  protected toggleMealTime(mealTime: MealTime): void {
    this.changeMealTime(mealTime, { active: !mealTime.active });
  }

  /** Moves it one place up or down: it swaps positions with its neighbour. */
  protected move(index: number, step: -1 | 1): void {
    const list = this.mealTimes();
    const current = list[index];
    const other = list[index + step];
    if (!current || !other) {
      return;
    }
    this.changeMealTime(current, { position: other.position });
    this.changeMealTime(other, { position: current.position });
  }

  private changeMealTime(
    mealTime: MealTime,
    changes: { name?: string; active?: boolean; position?: number },
  ): void {
    this.mealTimeError.set('');
    this.settingsApi.updateMealTime(mealTime.id, changes).subscribe({
      next: () => this.loadMealTimes(),
      error: (error: unknown) => {
        this.mealTimeError.set(problemMessage(error));
        this.loadMealTimes();
      },
    });
  }

  private loadMealTimes(): void {
    this.lookups.mealTimes(true).subscribe({
      next: (mealTimes) => this.mealTimes.set(mealTimes),
      error: (error: unknown) => this.mealTimeError.set(problemMessage(error)),
    });
  }
}
