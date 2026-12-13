import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzPopconfirmModule } from 'ng-zorro-antd/popconfirm';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { BrandApi } from '../../../api/business/brand-api';
import { problemMessage } from '../../../api/problem';
import { BrandService } from '../../../core/brand/brand.service';
import {
  MIN_CONTRAST,
  contrastWithWhite,
  formatContrast,
  isHexColor,
  tint,
} from '../../../core/brand/colors';
import { applyServerErrors, controlError } from '../../../shared/forms/server-errors';

type ColorField = 'primaryColor' | 'secondaryColor' | 'tertiaryColor';

/** A color written as #rrggbb (empty is left to `required`). */
function hexColor(control: AbstractControl<string>): ValidationErrors | null {
  return control.value && !isHexColor(control.value) ? { hex: true } : null;
}

/** A color too light for white text, with its contrast for the message. */
function readable(control: AbstractControl<string>): ValidationErrors | null {
  if (!control.value || !isHexColor(control.value)) {
    return null;
  }
  const contrast = contrastWithWhite(control.value);
  return contrast < MIN_CONTRAST ? { unreadable: formatContrast(contrast) } : null;
}

/** The same limits as erre-negocio, checked before sending so a wrong file is not uploaded. */
const LOGO_MAX_BYTES = 1024 * 1024;
const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

/** The same messages as erre-negocio. */
function logoProblem(file: File): string {
  if (!LOGO_TYPES.includes(file.type)) {
    return 'El logo debe ser una imagen PNG, JPEG o WebP.';
  }
  if (file.size > LOGO_MAX_BYTES) {
    return 'El logo debe pesar hasta 1 MB.';
  }
  return file.size === 0 ? 'El archivo del logo está vacío.' : '';
}

const COLOR_MESSAGES = {
  required: 'Es obligatorio.',
  hex: 'Debe ser un color como #0f766e.',
};

/** The same message as erre-negocio, so the user reads it the same before and after saving. */
function unreadableMessage(contrast: string): string {
  return `Con texto blanco no se lee bien (contraste ${contrast}:1; el mínimo es 4,5:1). Elige un tono más oscuro.`;
}

/**
 * Ajustes → Marca (only ADMIN): logo, name and up to three colors of the business, with a preview.
 * The contrast is checked while typing with the same formula as erre-negocio, which checks it
 * again. Once saved, the whole app is painted with the new brand without reloading.
 *
 * The logo is saved apart from the form, as soon as it is chosen: it is a file, not a field.
 */
@Component({
  selector: 'erre-brand-page',
  imports: [
    NgTemplateOutlet,
    ReactiveFormsModule,
    NzFormModule,
    NzInputModule,
    NzButtonModule,
    NzAlertModule,
    NzIconModule,
    NzTagModule,
    NzPopconfirmModule,
  ],
  templateUrl: './brand-page.html',
  styleUrl: './brand-page.scss',
})
export class BrandPage {
  private readonly api = inject(BrandApi);
  private readonly brands = inject(BrandService);
  private readonly messages = inject(NzMessageService);

  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly logoSaving = signal(false);
  protected readonly logoError = signal('');
  protected readonly logoUrl = this.brands.logoUrl;

  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(60)]],
    primaryColor: ['', [Validators.required, hexColor, readable]],
    secondaryColor: ['', [hexColor, readable]],
    tertiaryColor: ['', [hexColor, readable]],
  });

  private readonly value = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  });

  /** What the preview shows: the valid colors of the form, or the current ones. */
  protected readonly preview = computed(() => {
    const value = this.value();
    const valid = (color?: string) => (color && isHexColor(color) ? color : null);
    const primary = valid(value.primaryColor) ?? this.brands.brand().primaryColor;
    return {
      name: value.name?.trim() || this.brands.name(),
      primary,
      primaryLight: tint(primary, 0.9),
      logo: this.brands.logoUrl(),
      secondary: valid(value.secondaryColor),
      tertiary: valid(value.tertiaryColor),
    };
  });

  constructor() {
    const brand = this.brands.brand();
    this.form.reset({
      name: brand.name,
      primaryColor: brand.primaryColor,
      secondaryColor: brand.secondaryColor ?? '',
      tertiaryColor: brand.tertiaryColor ?? '',
    });
  }

  protected message(field: 'name' | ColorField): string {
    const control = this.form.controls[field];
    if (!(control.touched || control.dirty)) {
      return '';
    }
    const unreadable = control.errors?.['unreadable'];
    if (typeof unreadable === 'string') {
      return unreadableMessage(unreadable);
    }
    return controlError(
      this.form,
      field,
      field === 'name'
        ? { required: 'Es obligatorio.', maxlength: 'Debe tener hasta 60 caracteres.' }
        : COLOR_MESSAGES,
    );
  }

  /** Under each color: where it is used and, when readable, its contrast ("5,5:1"). */
  protected extra(field: ColorField, use: string): string {
    const color = this.form.controls[field].value;
    return color && isHexColor(color) && !this.form.controls[field].errors
      ? `${use} Contraste con texto blanco: ${formatContrast(contrastWithWhite(color))}:1.`
      : use;
  }

  /** The value for the native color picker, which only takes #rrggbb. */
  protected pickerValue(field: ColorField): string {
    const color = this.form.controls[field].value;
    return color && isHexColor(color) ? color.toLowerCase() : '#000000';
  }

  protected pick(field: ColorField, event: Event): void {
    const control = this.form.controls[field];
    control.setValue((event.target as HTMLInputElement).value);
    control.markAsDirty();
  }

  protected hasValue(field: ColorField): boolean {
    return this.form.controls[field].value !== '';
  }

  protected clear(field: 'secondaryColor' | 'tertiaryColor'): void {
    this.form.controls[field].setValue('');
    this.form.controls[field].markAsDirty();
  }

  /** Uploads the chosen image; a file that erre-negocio would reject is not sent. */
  protected chooseLogo(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    // Empty again, so choosing the same file after an error uploads it again
    input.value = '';
    if (!file) {
      return;
    }
    const problem = logoProblem(file);
    if (problem) {
      this.logoError.set(problem);
      return;
    }
    this.saveLogo(this.api.updateLogo(file), 'Logo guardado.');
  }

  protected removeLogo(): void {
    this.saveLogo(this.api.deleteLogo(), 'Logo quitado.');
  }

  private saveLogo(request: ReturnType<BrandApi['deleteLogo']>, done: string): void {
    this.logoSaving.set(true);
    this.logoError.set('');
    request.subscribe({
      next: (brand) => {
        this.logoSaving.set(false);
        this.brands.apply(brand);
        this.messages.success(done);
      },
      error: (error: unknown) => {
        this.logoSaving.set(false);
        this.logoError.set(problemMessage(error));
      },
    });
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.error.set('');
    const value = this.form.getRawValue();
    this.api
      .update({
        name: value.name.trim(),
        primaryColor: value.primaryColor,
        ...(value.secondaryColor ? { secondaryColor: value.secondaryColor } : {}),
        ...(value.tertiaryColor ? { tertiaryColor: value.tertiaryColor } : {}),
      })
      .subscribe({
        next: (brand) => {
          this.saving.set(false);
          this.brands.apply(brand);
          this.form.markAsPristine();
          this.messages.success('Marca guardada.');
        },
        error: (error: unknown) => {
          this.saving.set(false);
          if (!applyServerErrors(this.form, error)) {
            this.error.set(problemMessage(error));
          }
        },
      });
  }
}
