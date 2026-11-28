import { registerLocaleData } from '@angular/common';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import localeEs from '@angular/common/locales/es';
import { ApplicationConfig, LOCALE_ID, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { providePrimeNG } from 'primeng/config';
import { routes } from './app.routes';
import { provideAuth } from './core/auth/provide-auth';
import { APP_CONFIG, AppConfig } from './core/config/app-config';
import { ErrePreset } from './core/theme/erre-preset';
import { SPANISH } from './core/theme/es';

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
      providePrimeNG({
        theme: { preset: ErrePreset, options: { darkModeSelector: false } },
        translation: SPANISH,
      }),
    ],
  };
}
