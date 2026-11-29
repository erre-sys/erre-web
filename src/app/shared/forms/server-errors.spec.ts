import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, FormGroup } from '@angular/forms';
import { applyServerErrors, controlError } from './server-errors';

function validationProblem(errors: { field: string; message: string }[]) {
  return new HttpErrorResponse({
    status: 400,
    error: { title: 'Datos no válidos', status: 400, code: 'VALIDATION_FAILED', errors },
  });
}

describe('server errors', () => {
  it('puts each field error of the API on its control', () => {
    const form = new FormGroup({ code: new FormControl('KG!'), name: new FormControl('') });

    const applied = applyServerErrors(
      form,
      validationProblem([{ field: 'code', message: 'Usa minúsculas.' }]),
    );

    expect(applied).toBe(true);
    expect(controlError(form, 'code', {})).toBe('Usa minúsculas.');
    expect(form.controls.name.errors).toBeNull();
  });

  it('reports when no field matches, so the page shows the general message', () => {
    const form = new FormGroup({ name: new FormControl('') });

    expect(applyServerErrors(form, validationProblem([{ field: 'other', message: 'x' }]))).toBe(
      false,
    );
  });

  it('uses the client-side message when there is no server error', () => {
    const form = new FormGroup({ name: new FormControl('') });
    form.controls.name.setErrors({ required: true });

    expect(controlError(form, 'name', { required: 'Es obligatorio.' })).toBe('Es obligatorio.');
  });
});
