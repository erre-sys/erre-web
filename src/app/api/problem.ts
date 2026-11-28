import { HttpErrorResponse } from '@angular/common/http';
import { Problem } from './generated/inventory';

/**
 * The Spanish message of an API error (Problem Details), or a generic one when the API could not
 * be reached or answered something else.
 */
export function problemMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    const problem = error.error as Partial<Problem> | null;
    if (problem?.detail) {
      return problem.detail;
    }
    if (problem?.title) {
      return problem.title;
    }
    if (error.status === 0) {
      return 'No se pudo conectar con el servidor.';
    }
    if (error.status === 401) {
      return 'Tu sesión terminó. Vuelve a iniciar sesión.';
    }
  }
  return 'Ocurrió un error inesperado.';
}
