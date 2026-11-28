import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { ToolbarModule } from 'primeng/toolbar';
import { AuthService } from '../core/auth/auth.service';

/** Navigation entries of the side menu. */
interface NavItem {
  label: string;
  icon: string;
  link: string;
}

/** Frame of the backoffice: header with the user, side menu and the current screen. */
@Component({
  selector: 'erre-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ToolbarModule, ButtonModule, TagModule],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class Shell {
  protected readonly auth = inject(AuthService);

  protected readonly nav: NavItem[] = [{ label: 'Inicio', icon: 'pi pi-home', link: '/' }];
}
