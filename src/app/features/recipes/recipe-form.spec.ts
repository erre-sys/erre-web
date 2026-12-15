import { Recipe } from '../../api/generated/recipes';
import { RecipeFormValue, controlOf, createBody, formValue, formulaBody } from './recipe-form';

const VALUE: RecipeFormValue = {
  name: '  Ragú de res ',
  mode: 'BATCH',
  producedItem: { id: 'ragu', name: 'Ragú', dimension: 'MASS' },
  mealTimeIds: ['lunch'],
  yieldQuantity: '2.5',
  yieldUnit: 'kg',
  portionQuantity: '150',
  portionUnit: 'g',
  minutes: 90,
  note: '  ',
  lines: [
    {
      kind: 'item',
      part: { id: 'beef', name: 'Carne', dimension: 'MASS' },
      quantity: '1.2',
      unit: 'kg',
    },
    {
      kind: 'recipe',
      part: { id: 'sauce', name: 'Salsa', dimension: 'VOLUME' },
      quantity: '400',
      unit: 'ml',
    },
  ],
};

describe('recipe form', () => {
  it('builds the new recipe with the formula nested, as the API takes it', () => {
    expect(createBody(VALUE)).toEqual({
      name: 'Ragú de res',
      mode: 'BATCH',
      producedItemId: 'ragu',
      mealTimeIds: ['lunch'],
      formula: {
        yield: { quantity: '2.5', unit: 'kg' },
        portionSize: { quantity: '150', unit: 'g' },
        minutes: 90,
        lines: [
          { itemId: 'beef', quantity: '1.2', unit: 'kg' },
          { recipeId: 'sauce', quantity: '400', unit: 'ml' },
        ],
      },
    });
  });

  it('does not send a produced item for a recipe made to order', () => {
    const body = createBody({ ...VALUE, mode: 'TO_ORDER' });

    expect('producedItemId' in body).toBe(false);
  });

  it('sends the note only when it has text', () => {
    expect(formulaBody({ ...VALUE, note: ' Fuego lento ' }).note).toBe('Fuego lento');
    expect('note' in formulaBody(VALUE)).toBe(false);
  });

  it('reads a version in base units, with the dimension of each line', () => {
    const recipe = {
      id: 'r1',
      name: 'Pasta',
      mode: 'TO_ORDER',
      producedItemId: null,
      mealTimeIds: ['lunch'],
      version: {
        number: 2,
        yield: { quantity: '300', unit: 'g' },
        portionSize: { quantity: '300', unit: 'g' },
        minutes: 5,
        note: null,
        lines: [
          {
            itemId: null,
            recipeId: 'sauce',
            name: 'Salsa',
            quantity: { quantity: '100', unit: 'ml' },
          },
          {
            itemId: 'egg',
            recipeId: null,
            name: 'Huevo',
            quantity: { quantity: '2', unit: 'unit' },
          },
        ],
      },
    } as unknown as Recipe;

    const value = formValue(recipe, null);

    expect(value.note).toBe('');
    expect(value.lines).toEqual([
      {
        kind: 'recipe',
        part: { id: 'sauce', name: 'Salsa', dimension: 'VOLUME' },
        quantity: '100',
        unit: 'ml',
      },
      {
        kind: 'item',
        part: { id: 'egg', name: 'Huevo', dimension: 'COUNT' },
        quantity: '2',
        unit: 'unit',
      },
    ]);
  });

  it('shows each error of the API on its control', () => {
    expect(controlOf('name')).toBe('name');
    expect(controlOf('producedItemId')).toBe('producedItem');
    expect(controlOf('formula.yield.unit')).toBe('yieldUnit');
    expect(controlOf('portionSize.quantity')).toBe('portionQuantity');
    expect(controlOf('formula.lines[1].unit')).toBe('lines[1].unit');
    expect(controlOf('lines[0].recipeId')).toBe('lines[0].part');
    expect(controlOf('formula.lines[2]')).toBe('lines[2].part');
  });
});
