import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { FormGroup } from '@angular/forms';
import { provideNzIcons } from 'ng-zorro-antd/icon';
import { Recipe } from '../../api/generated/recipes';
import { APP_CONFIG } from '../../core/config/app-config';
import { ICONS } from '../../core/theme/icons';
import { BatchForm } from './batch-form';

const API = '/recetas';

const RAGU = {
  id: 'r1',
  name: 'Ragú de res',
  mode: 'BATCH',
  producedItemId: 'ragu',
  version: {
    number: 3,
    yield: { quantity: '2500', unit: 'g' },
    portionSize: { quantity: '150', unit: 'g' },
  },
} as Recipe;

const UNITS = [
  { code: 'g', name: 'Gramo', dimension: 'MASS', baseFactor: '1', standard: true, active: true },
  { code: 'kg', name: 'Kilo', dimension: 'MASS', baseFactor: '1000', standard: true, active: true },
];

/** The protected members the tests drive, as the template does. */
interface FormView {
  form: FormGroup;
  portions: () => string;
  submit(): void;
}

async function render(tracksLots: boolean) {
  await TestBed.configureTestingModule({
    imports: [BatchForm],
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideNzIcons(ICONS),
      {
        provide: APP_CONFIG,
        useValue: { auth: { issuer: 'x', clientId: 'y' }, api: { recipes: API } },
      },
    ],
  }).compileComponents();
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(BatchForm);
  fixture.componentRef.setInput('recipeId', 'r1');
  fixture.componentRef.setInput('visible', true);
  fixture.detectChanges();
  http.expectOne(`${API}/units`).flush(UNITS);
  // Starts with the recipe it came from
  http.expectOne(`${API}/recipes/r1`).flush(RAGU);
  http
    .expectOne(`${API}/ingredients/ragu`)
    .flush({ itemId: 'ragu', name: 'Ragú', dimension: 'MASS', tracksLots });
  fixture.detectChanges();
  return { http, fixture, view: fixture.componentInstance as unknown as FormView };
}

describe('BatchForm', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('says how many portions the batch makes', async () => {
    const { view } = await render(false);

    view.form.controls['quantity'].setValue('4');
    view.form.controls['unit'].setValue('kg');

    expect(view.portions()).toBe('= 26 porciones de 150 g, sobran 100 g');
  });

  it('sends the batch without lot or expiry when the preparation keeps no lots', async () => {
    const { http, view } = await render(false);
    view.form.controls['quantity'].setValue('2.5');
    view.form.controls['unit'].setValue('kg');
    view.form.controls['lotCode'].setValue('L-1');

    view.submit();

    const request = http.expectOne(`${API}/batches`);
    expect(request.request.body).toEqual({
      recipeId: 'r1',
      quantity: { quantity: '2.5', unit: 'kg' },
    });
    request.flush({});
  });

  it('asks for the expiry when the preparation keeps lots', async () => {
    const { http, view } = await render(true);
    view.form.controls['quantity'].setValue('2.5');

    view.submit();
    http.expectNone(`${API}/batches`);
    expect(view.form.controls['expiryDate'].hasError('required')).toBe(true);

    view.form.controls['expiryDate'].setValue('2027-01-09');
    view.form.controls['note'].setValue(' Para la cena ');
    view.submit();
    const request = http.expectOne(`${API}/batches`);
    expect(request.request.body).toEqual({
      recipeId: 'r1',
      quantity: { quantity: '2.5', unit: 'g' },
      expiryDate: '2027-01-09',
      note: 'Para la cena',
    });
    request.flush({});
  });
});
