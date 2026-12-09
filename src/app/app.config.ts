import { registerLocaleData } from '@angular/common';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import localeEs from '@angular/common/locales/es';
import { ApplicationConfig, LOCALE_ID, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideNzConfig } from 'ng-zorro-antd/core/config';
import { es_ES, provideNzI18n } from 'ng-zorro-antd/i18n';
import { provideNzIcons } from 'ng-zorro-antd/icon';
import { routes } from './app.routes';
import { provideAuth } from './core/auth/provide-auth';
import { provideBrand } from './core/brand/provide-brand';
import { APP_CONFIG, AppConfig } from './core/config/app-config';
import { ICONS } from './core/theme/icons';
import { ERRE_THEME } from './core/theme/theme';

registerLocaleData(localeEs);

export function appConfig(config: AppConfig): ApplicationConfig {
  return {
    providers: [
      provideBrowserGlobalErrorListeners(),
      { provide: APP_CONFIG, useValue: config },
      { provide: LOCALE_ID, useValue: 'es' },
      provideRouter(routes, withComponentInputBinding()),
      // The OIDC interceptor of angular-oauth2-oidc is class-based (registered through DI)
      provideHttpClient(withInterceptorsFromDi()),
      provideAuth(config),
      provideBrand(),
      provideNzI18n(es_ES),
      provideNzIcons(ICONS),
      provideNzConfig({ theme: ERRE_THEME }),
    ],
  };
}
