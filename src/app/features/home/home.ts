import { Component, inject } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';

/**
 * Landing screen: greets the user. It asks nothing of the APIs; later it can show a summary (low
 * stock, today's sales).
 */
@Component({
  selector: 'erre-home',
  templateUrl: './home.html',
})
export class Home {
  protected readonly auth = inject(AuthService);
}
