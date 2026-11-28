import { Component, inject, signal } from '@angular/core';
import { CardModule } from 'primeng/card';
import { MessageModule } from 'primeng/message';
import { SkeletonModule } from 'primeng/skeleton';
import { UnitsApi } from '../../api/inventory/units-api';
import { problemMessage } from '../../api/problem';
import { AuthService } from '../../core/auth/auth.service';

/** State of the connection check with the inventory API. */
type ApiStatus =
  { state: 'loading' } | { state: 'ok'; units: number } | { state: 'error'; message: string };

/** Landing screen: greets the user and checks the inventory API with their token. */
@Component({
  selector: 'erre-home',
  imports: [CardModule, MessageModule, SkeletonModule],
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
