import { DOCUMENT, Injectable, computed, inject, signal } from '@angular/core';
import { NzConfigService } from 'ng-zorro-antd/core/config';
import { catchError, firstValueFrom, of, timeout } from 'rxjs';
import { BrandApi } from '../../api/business/brand-api';
import { Brand } from '../../api/generated/business';
import { ERRE_THEME } from '../theme/theme';
import { tint } from './colors';

/** The brand of erre: what everyone sees until the admin sets the one of the business. */
export const ERRE_BRAND: Brand = {
  name: 'erre',
  primaryColor: ERRE_THEME.primaryColor ?? '#0f766e',
  secondaryColor: null,
  tertiaryColor: null,
  logoVersion: null,
};

/** The icon of the tab when the business has no logo (src/index.html). */
export const ERRE_FAVICON = 'favicon.ico';

/** How long the start of the app waits for the brand before showing the one of erre. */
const LOAD_TIMEOUT_MS = 2000;

/**
 * The brand of the business (ADR 0032), applied to the whole app at runtime: the primary color of
 * NG-ZORRO and its light tints, and two CSS variables for the rest:
 * - `--erre-secondary`: header and side menu (only when the business chose it).
 * - `--erre-tertiary`: tags and highlights (only when the business chose it).
 *
 * The logo, when the business has one, goes in the header and in the tab of the browser.
 *
 * If erre-negocio does not answer, the app keeps the brand of erre: never a broken screen.
 */
@Injectable({ providedIn: 'root' })
export class BrandService {
  private readonly api = inject(BrandApi);
  private readonly nzConfig = inject(NzConfigService);
  private readonly document = inject(DOCUMENT);
  private readonly current = signal<Brand>(ERRE_BRAND);

  readonly brand = this.current.asReadonly();
  readonly name = computed(() => this.current().name);

  /** Address of the logo of the business, or null without logo. */
  readonly logoUrl = computed(() => {
    const version = this.current().logoVersion;
    return version ? this.api.logoUrl(version) : null;
  });

  /** Before the app starts. Never fails: without an answer in time, the brand of erre. */
  async load(): Promise<void> {
    const brand = await firstValueFrom(
      this.api.get().pipe(
        timeout(LOAD_TIMEOUT_MS),
        catchError(() => of(ERRE_BRAND)),
      ),
    );
    this.apply(brand);
  }

  /** Paints the app with the brand; also after the admin saves a new one. */
  apply(brand: Brand): void {
    this.current.set(brand);
    this.nzConfig.set('theme', { ...ERRE_THEME, primaryColor: brand.primaryColor });
    // Inline on <html>: outranks the `:root` block NG-ZORRO writes for its own tints
    const root = this.document.documentElement.style;
    root.setProperty('--ant-primary-1', tint(brand.primaryColor, 0.9));
    root.setProperty('--ant-primary-2', tint(brand.primaryColor, 0.78));
    setOrRemove(root, '--erre-secondary', brand.secondaryColor);
    setOrRemove(root, '--erre-tertiary', brand.tertiaryColor);
    this.setFavicon(this.logoUrl());
  }

  /** The logo of the business in the tab of the browser; without logo, the icon of erre. */
  private setFavicon(logoUrl: string | null): void {
    let icon = this.document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!icon) {
      icon = this.document.createElement('link');
      icon.rel = 'icon';
      this.document.head.appendChild(icon);
    }
    // The type comes from the image itself (PNG, JPEG or WebP)
    icon.removeAttribute('type');
    icon.setAttribute('href', logoUrl ?? ERRE_FAVICON);
  }
}

function setOrRemove(style: CSSStyleDeclaration, name: string, value?: string | null): void {
  if (value) {
    style.setProperty(name, value);
  } else {
    style.removeProperty(name);
  }
}
