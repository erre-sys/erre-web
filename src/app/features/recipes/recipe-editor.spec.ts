import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideNzIcons } from 'ng-zorro-antd/icon';
import { Recipe } from '../../api/generated/recipes';
import { AuthService } from '../../core/auth/auth.service';
import { APP_CONFIG } from '../../core/config/app-config';
import { ICONS } from '../../core/theme/icons';
import { RecipeEditor } from './recipe-editor';
import { RecipeForm } from './recipe-form';

const API = '/api/v1/recetas';

const UNITS = [
  { code: 'g', name: 'Gramo', dimension: 'MASS', baseFactor: '1', standard: true, active: true },
  { code: 'kg', name: 'Kilo', dimension: 'MASS', baseFactor: '1000', standard: true, active: true },
];

const RECIPE = {
  id: 'r1',
  name: 'Pan',
  mode: 'TO_ORDER',
  producedItemId: null,
  mealTimeIds: [],
  author: 'ana',
  active: true,
  currentVersion: 2,
  version: {
    number: 2,
    validFrom: '2026-12-14T03:00:00Z',
    createdBy: 'ana',
    yield: { quantity: '1000', unit: 'g' },
    portionSize: { quantity: '100', unit: 'g' },
    portions: '10',
    minutes: 20,
    note: null,
    lines: [
      { itemId: 'flour', recipeId: null, name: 'Harina', quantity: { quantity: '600', unit: 'g' } },
    ],
  },
} as Recipe;

async function render(roles: string[], id?: string) {
  await TestBed.configureTestingModule({
    imports: [RecipeEditor],
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter([]),
      provideNzIcons(ICONS),
      {
        provide: APP_CONFIG,
        useValue: { auth: { issuer: 'x', clientId: 'y' }, api: { recipes: API } },
      },
      {
        provide: AuthService,
        useValue: { hasRole: (role: string) => roles.includes(role), roles: signal(roles) },
      },
    ],
  }).compileComponents();
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(RecipeEditor);
  if (id) {
    fixture.componentRef.setInput('id', id);
  }
  fixture.detectChanges();
  http.expectOne(`${API}/units`).flush(UNITS);
  http.expectOne((r) => r.url === `${API}/meal-times`).flush([]);
  if (id) {
    http.expectOne((r) => r.url === `${API}/recipes/${id}`).flush(RECIPE);
    http.expectOne(`${API}/recipes/${id}/versions`).flush([
      { number: 2, validFrom: '', createdBy: 'ana', portions: '10' },
      { number: 1, validFrom: '', createdBy: 'ana', portions: '8' },
    ]);
  }
  fixture.detectChanges();
  return { fixture, http, editor: fixture.componentInstance as unknown as EditorView };
}

/** The protected members the tests drive, as the template does. */
interface EditorView {
  form: RecipeForm;
  lines: RecipeForm['controls']['lines'];
  editable: () => boolean;
  formulaChanged: () => boolean;
  save(): void;
  onPart(line: unknown, part: unknown): void;
}

describe('RecipeEditor', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('creates a recipe and opens it', async () => {
    const { http, editor } = await render(['ADMIN']);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    editor.form.patchValue({
      name: 'Pan',
      yieldQuantity: '1',
      yieldUnit: 'kg',
      portionQuantity: '100',
      portionUnit: 'g',
      minutes: 20,
    });
    editor.onPart(editor.lines.at(0), { id: 'flour', name: 'Harina', dimension: 'MASS' });
    editor.lines.at(0).controls.quantity.setValue('600');

    editor.save();

    const request = http.expectOne(`${API}/recipes`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body.formula.lines).toEqual([
      { itemId: 'flour', quantity: '600', unit: 'g' },
    ]);
    request.flush({ ...RECIPE, id: 'new' });
    expect(navigate).toHaveBeenCalledWith(['/recetas', 'new'], { replaceUrl: true });
  });

  it('does not send an incomplete recipe', async () => {
    const { http, editor } = await render(['ADMIN']);

    editor.save();

    http.expectNone(`${API}/recipes`);
    expect(editor.form.controls.name.touched).toBe(true);
  });

  it('saves a changed formula as a new version, and the name without one', async () => {
    const { http, editor } = await render(['ADMIN', 'CAJERO'], 'r1');
    http.expectOne((r) => r.url === `${API}/recipes/r1/cost`).flush(null);
    // As typing does: dirty first, then the value
    editor.form.controls.name.markAsDirty();
    editor.form.controls.name.setValue('Pan de molde');
    editor.form.controls.minutes.markAsDirty();
    editor.form.controls.minutes.setValue(25);

    expect(editor.formulaChanged()).toBe(true);
    editor.save();

    const rename = http.expectOne(`${API}/recipes/r1`);
    expect(rename.request.method).toBe('PATCH');
    expect(rename.request.body).toEqual({ name: 'Pan de molde', mealTimeIds: [] });
    rename.flush({});
    const version = http.expectOne(`${API}/recipes/r1/versions`);
    expect(version.request.method).toBe('POST');
    expect(version.request.body.minutes).toBe(25);
    version.flush({});
    // It reads the recipe again, with its new version
    http.expectOne((r) => r.url === `${API}/recipes/r1`).flush(RECIPE);
    http.expectOne(`${API}/recipes/r1/versions`).flush([]);
  });

  it('is read only for who does not edit, without costs for the seller', async () => {
    const { http, editor } = await render(['VENDEDOR'], 'r1');

    expect(editor.editable()).toBe(false);
    expect(editor.form.disabled).toBe(true);
    http.expectNone((r) => r.url === `${API}/recipes/r1/cost`);
  });
});
