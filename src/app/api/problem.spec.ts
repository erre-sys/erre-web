import { HttpErrorResponse } from '@angular/common/http';
import { problemMessage } from './problem';

describe('problemMessage', () => {
  it('uses the detail of a Problem', () => {
    const error = new HttpErrorResponse({
      status: 404,
      error: { title: 'Unidad no encontrada', status: 404, detail: 'No existe la unidad «onza».' },
    });

    expect(problemMessage(error)).toBe('No existe la unidad «onza».');
  });

  it('falls back to the title', () => {
    const error = new HttpErrorResponse({
      status: 403,
      error: { title: 'Acceso denegado', status: 403 },
    });

    expect(problemMessage(error)).toBe('Acceso denegado');
  });

  it('explains when the server cannot be reached', () => {
    expect(problemMessage(new HttpErrorResponse({ status: 0 }))).toBe(
      'No se pudo conectar con el servidor.',
    );
  });

  it('has a generic message for anything else', () => {
    expect(problemMessage(new Error('boom'))).toBe('Ocurrió un error inesperado.');
  });
});

describe('problemFieldErrors and problemCode', () => {
  it('reads the code and the first message of each field', async () => {
    const { problemCode, problemFieldErrors } = await import('./problem');
    const error = new HttpErrorResponse({
      status: 400,
      error: {
        title: 'Datos no válidos',
        status: 400,
        code: 'VALIDATION_FAILED',
        errors: [
          { field: 'code', message: 'Primero' },
          { field: 'code', message: 'Segundo' },
          { field: 'name', message: 'Es obligatorio.' },
        ],
      },
    });

    expect(problemCode(error)).toBe('VALIDATION_FAILED');
    expect(problemFieldErrors(error)).toEqual({ code: 'Primero', name: 'Es obligatorio.' });
    expect(problemFieldErrors(new Error('x'))).toEqual({});
  });
});
