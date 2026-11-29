import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzModalModule } from 'ng-zorro-antd/modal';
import { NzPopconfirmModule } from 'ng-zorro-antd/popconfirm';
import { NzTableModule } from 'ng-zorro-antd/table';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { ItemCategory } from '../../../api/generated/inventory';
import { CategoriesApi } from '../../../api/inventory/categories-api';
import { problemCode, problemMessage } from '../../../api/problem';
import { AuthService } from '../../../core/auth/auth.service';
import { applyServerErrors, controlError } from '../../../shared/forms/server-errors';

const NAME_MESSAGES = {
  required: 'Es obligatorio.',
  maxlength: 'Debe tener hasta 60 caracteres.',
};

/**
 * Item categories (Vegetales, Abarrotes...). Never deleted: an inactive category keeps its items
 * but new items cannot use it.
 */
@Component({
  selector: 'erre-categories-page',
  imports: [
    ReactiveFormsModule,
    NzTableModule,
    NzButtonModule,
    NzIconModule,
    NzTagModule,
    NzPopconfirmModule,
    NzModalModule,
    NzFormModule,
    NzInputModule,
    NzAlertModule,
  ],
  templateUrl: './categories-page.html',
})
export class CategoriesPage {
  private readonly api = inject(CategoriesApi);
  private readonly messages = inject(NzMessageService);
  private readonly auth = inject(AuthService);

  protected readonly canEdit = computed(() => this.auth.hasRole('ADMIN'));
  protected readonly categories = signal<ItemCategory[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');

  protected readonly formVisible = signal(false);
  protected readonly editing = signal<ItemCategory | null>(null);
  protected readonly saving = signal(false);
  protected readonly formError = signal('');
  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(60)]],
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set('');
    this.api.list().subscribe({
      next: (categories) => {
        this.categories.set(categories);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.error.set(problemMessage(error));
        this.loading.set(false);
      },
    });
  }

  protected open(category: ItemCategory | null): void {
    this.editing.set(category);
    this.formError.set('');
    this.form.reset({ name: category?.name ?? '' });
    this.formVisible.set(true);
  }

  protected nameError(): string {
    const control = this.form.controls.name;
    return control.touched || control.dirty ? controlError(this.form, 'name', NAME_MESSAGES) : '';
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const name = this.form.getRawValue().name.trim();
    const category = this.editing();
    this.saving.set(true);
    const request = category ? this.api.update(category.id, { name }) : this.api.create({ name });
    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.formVisible.set(false);
        this.messages.success(category ? 'Cambios guardados.' : `Categoría «${name}» creada.`);
        this.load();
      },
      error: (error: unknown) => {
        this.saving.set(false);
        if (problemCode(error) === 'CATEGORY_ALREADY_EXISTS') {
          this.form.controls.name.setErrors({ server: problemMessage(error) });
        } else if (!applyServerErrors(this.form, error)) {
          this.formError.set(problemMessage(error));
        }
      },
    });
  }

  protected toggleActive(category: ItemCategory): void {
    this.api.update(category.id, { active: !category.active }).subscribe({
      next: (updated) => {
        this.messages.success(
          updated.active ? `«${updated.name}» está activa.` : `«${updated.name}» está inactiva.`,
        );
        this.load();
      },
      error: (error: unknown) => this.messages.error(problemMessage(error)),
    });
  }
}
