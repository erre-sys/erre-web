import { AbstractControl, FormGroup } from '@angular/forms';
import { problemFieldErrors } from '../../api/problem';

/**
 * Puts the field errors returned by the API on the matching form controls (error key `server`),
 * so they show next to the field. Returns true if at least one field got an error. `aliases` maps a
 * field of the API to the control that shows it, when their names differ. A field of a list
 * (`items[1].unit`) goes to the control of that row of the form array (`items.1.unit`).
 */
export function applyServerErrors(
  form: FormGroup,
  error: unknown,
  aliases: Record<string, string> = {},
): boolean {
  let applied = false;
  for (const [field, message] of Object.entries(problemFieldErrors(error))) {
    const control = form.get((aliases[field] ?? field).replace(/\[(\d+)\]/g, '.$1'));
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

/**
 * The message under a control once the user touched it: its server error, or the message of its
 * first client-side error found in `messages` (error key → text).
 */
export function controlMessage(
  control: AbstractControl | null,
  messages: Record<string, string>,
): string {
  if (!control || !(control.touched || control.dirty) || !control.errors) {
    return '';
  }
  const errors = control.errors;
  if (typeof errors['server'] === 'string') {
    return errors['server'];
  }
  const key = Object.keys(errors).find((name) => name in messages);
  return key ? messages[key] : '';
}
