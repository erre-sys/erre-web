import { Injectable, effect, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { BrandService } from './brand.service';

/**
 * Title of the browser tab: the screen and the name of the business ("Compras · Al Vacío"). It
 * changes when the screen changes and when the admin renames the business.
 */
@Injectable({ providedIn: 'root' })
export class BrandTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly brand = inject(BrandService);
  private screen = '';

  constructor() {
    super();
    effect(() => this.render(this.brand.name()));
  }

  override updateTitle(snapshot: RouterStateSnapshot): void {
    this.screen = this.buildTitle(snapshot) ?? '';
    this.render(this.brand.name());
  }

  private render(business: string): void {
    this.title.setTitle(this.screen ? `${this.screen} · ${business}` : business);
  }
}
