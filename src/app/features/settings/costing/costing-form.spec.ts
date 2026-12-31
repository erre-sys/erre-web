import { FormBuilder } from '@angular/forms';
import { TestBed } from '@angular/core/testing';
import { costingBody, costingForm, indirectForm, repeatedNames } from './costing-form';

describe('costing form', () => {
  it('finds an indirect cost that repeats a name, ignoring case and spaces', () => {
    expect(repeatedNames(['Envase', 'Gas', ' envase ', ''])).toEqual([2]);
    expect(repeatedNames(['Envase', 'Gas'])).toEqual([]);
  });

  it('sends the settings whole, with the names trimmed', () => {
    const fb = TestBed.inject(FormBuilder);
    const form = costingForm(fb);
    form.controls.indirectCosts.push(
      indirectForm(fb, { name: ' Envase al vacío ', kind: 'PER_PORTION', value: '0.35' }),
    );
    form.patchValue({ costPerMinute: '0.08', contingencyPercent: '5', costBasis: 'WITH_VAT' });

    expect(costingBody(form)).toEqual({
      costPerMinute: '0.08',
      contingencyPercent: '5',
      targetFoodCostPercent: '30',
      costBasis: 'WITH_VAT',
      indirectCosts: [{ name: 'Envase al vacío', kind: 'PER_PORTION', value: '0.35' }],
    });
  });

  it('does not take a target food cost of zero or over 100', () => {
    const form = costingForm(TestBed.inject(FormBuilder));

    form.controls.targetFoodCostPercent.setValue('0');
    expect(form.controls.targetFoodCostPercent.hasError('overZero')).toBe(true);
    form.controls.targetFoodCostPercent.setValue('101');
    expect(form.controls.targetFoodCostPercent.hasError('pattern')).toBe(true);
    form.controls.targetFoodCostPercent.setValue('33.5');
    expect(form.controls.targetFoodCostPercent.valid).toBe(true);
  });
});
