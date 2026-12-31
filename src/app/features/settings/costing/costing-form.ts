import { AbstractControl, FormBuilder, Validators } from '@angular/forms';
import { CostSettings, CostSettingsReplace, IndirectCost } from '../../../api/generated/recipes';

/** An amount as the API takes it: up to 13 digits and 6 decimals. */
export const AMOUNT = /^\d{1,13}(\.\d{1,6})?$/;
/** A percent from 0 to 100, up to 2 decimals. */
export const PERCENT = /^(100(\.0{1,2})?|\d{1,2}(\.\d{1,2})?)$/;

/** Limits of the API. */
export const INDIRECT_COSTS_MAX = 20;
export const INDIRECT_NAME_MAX = 60;

function overZero(control: AbstractControl<string>): { overZero: true } | null {
  return control.value && PERCENT.test(control.value) && Number(control.value) <= 0
    ? { overZero: true }
    : null;
}

/** Two indirect costs with the same name, ignoring case and spaces: marks the second. */
export function repeatedNames(names: string[]): number[] {
  const seen = new Set<string>();
  return names.flatMap((name, index) => {
    const key = name.trim().toLowerCase();
    if (!key) {
      return [];
    }
    if (seen.has(key)) {
      return [index];
    }
    seen.add(key);
    return [];
  });
}

export function indirectForm(fb: FormBuilder, cost?: IndirectCost) {
  return fb.nonNullable.group({
    name: [cost?.name ?? '', [Validators.required, Validators.maxLength(INDIRECT_NAME_MAX)]],
    kind: fb.nonNullable.control<IndirectCost['kind']>(cost?.kind ?? 'PER_PORTION'),
    value: [cost?.value ?? '', [Validators.required, Validators.pattern(AMOUNT)]],
  });
}

export type IndirectForm = ReturnType<typeof indirectForm>;

/** The settings of costing: labor, contingency, the target food cost and the indirect costs. */
export function costingForm(fb: FormBuilder) {
  const nonNullable = fb.nonNullable;
  return nonNullable.group({
    costPerMinute: ['0', [Validators.required, Validators.pattern(AMOUNT)]],
    contingencyPercent: ['0', [Validators.required, Validators.pattern(PERCENT)]],
    targetFoodCostPercent: ['30', [Validators.required, Validators.pattern(PERCENT), overZero]],
    costBasis: nonNullable.control<CostSettings['costBasis']>('WITHOUT_VAT'),
    indirectCosts: nonNullable.array<IndirectForm>([], Validators.maxLength(INDIRECT_COSTS_MAX)),
  });
}

export type CostingForm = ReturnType<typeof costingForm>;

/** The settings as the API takes them: replaced whole. */
export function costingBody(form: CostingForm): CostSettingsReplace {
  const value = form.getRawValue();
  return {
    costPerMinute: value.costPerMinute,
    contingencyPercent: value.contingencyPercent,
    targetFoodCostPercent: value.targetFoodCostPercent,
    costBasis: value.costBasis,
    indirectCosts: value.indirectCosts.map((cost) => ({ ...cost, name: cost.name.trim() })),
  };
}
