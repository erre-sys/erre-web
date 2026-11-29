import { FormGroup } from '@angular/forms';
import { problemFieldErrors } from '../../api/problem';

/**
 * Puts the field errors returned by the API on the matching form controls (error key `server`),
 * so they show next to the field. Returns true if at least one field got an error.
 */
export function applyServerErrors(form: FormGroup, error: unknown): boolean {
  let applied = false;
  for (const [field, message] of Object.entries(problemFieldErrors(error))) {
    const control = form.get(field);
    if (control) {
      control.setErrors({ ...control.errors, server: message });
      control.markAsTouched();
      applied = true;
    }
  }
  return applied;
}

/** The message to show under a control: its server error or the given client-side message. */
export function controlError(form: FormGroup, field: string, messages: Record<string, string>) {
  const errors = form.get(field)?.errors;
  if (!errors) {
    return '';
  }
  if (typeof errors['server'] === 'string') {
    return errors['server'];
  }
  const key = Object.keys(errors).find((name) => name in messages);
  return key ? messages[key] : '';
}
