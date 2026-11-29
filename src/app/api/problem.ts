import { HttpErrorResponse } from '@angular/common/http';
import { Problem } from './generated/inventory';

function problemOf(error: unknown): Partial<Problem> | null {
  if (error instanceof HttpErrorResponse && error.error && typeof error.error === 'object') {
    return error.error as Partial<Problem>;
  }
  return null;
}

/**
 * The Spanish message of an API error (Problem Details), or a generic one when the API could not
 * be reached or answered something else.
 */
export function problemMessage(error: unknown): string {
  const problem = problemOf(error);
  if (problem?.detail) {
    return problem.detail;
  }
  if (problem?.title) {
    return problem.title;
  }
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) {
      return 'No se pudo conectar con el servidor.';
    }
    if (error.status === 401) {
      return 'Tu sesión terminó. Vuelve a iniciar sesión.';
    }
  }
  return 'Ocurrió un error inesperado.';
}

/** The `code` of the Problem (UNIT_ALREADY_EXISTS...), to react to a specific error. */
export function problemCode(error: unknown): Problem['code'] | undefined {
  return problemOf(error)?.code;
}

/** Field errors of a VALIDATION_FAILED problem: field name → Spanish message. */
export function problemFieldErrors(error: unknown): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const item of problemOf(error)?.errors ?? []) {
    errors[item.field] ??= item.message;
  }
  return errors;
}
