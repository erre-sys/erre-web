import {
  EnvironmentProviders,
  inject,
  makeEnvironmentProviders,
  provideAppInitializer,
} from '@angular/core';
import { provideOAuthClient } from 'angular-oauth2-oidc';
import { AppConfig } from '../config/app-config';
import { AuthService } from './auth.service';

/** OIDC client; the access token is only sent to the APIs of erre, never to other hosts. */
export function provideAuth(config: AppConfig): EnvironmentProviders {
  return makeEnvironmentProviders([
    provideOAuthClient({
      resourceServer: {
        allowedUrls: [config.api.inventory, config.api.business],
        sendAccessToken: true,
      },
    }),
    provideAppInitializer(() => inject(AuthService).init()),
  ]);
}
