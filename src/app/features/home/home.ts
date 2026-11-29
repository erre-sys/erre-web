import { Component, inject, signal } from '@angular/core';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzCardModule } from 'ng-zorro-antd/card';
import { NzSkeletonModule } from 'ng-zorro-antd/skeleton';
import { UnitsApi } from '../../api/inventory/units-api';
import { problemMessage } from '../../api/problem';
import { AuthService } from '../../core/auth/auth.service';

/** State of the connection check with the inventory API. */
type ApiStatus =
  { state: 'loading' } | { state: 'ok'; units: number } | { state: 'error'; message: string };

/** Landing screen: greets the user and checks the inventory API with their token. */
@Component({
  selector: 'erre-home',
  imports: [NzCardModule, NzAlertModule, NzSkeletonModule],
  templateUrl: './home.html',
})
export class Home {
  protected readonly auth = inject(AuthService);
  protected readonly status = signal<ApiStatus>({ state: 'loading' });

  constructor() {
    inject(UnitsApi)
      .list({ size: 1 })
      .subscribe({
        next: (page) => this.status.set({ state: 'ok', units: page.page.totalElements }),
        error: (error: unknown) =>
          this.status.set({ state: 'error', message: problemMessage(error) }),
      });
  }
}
