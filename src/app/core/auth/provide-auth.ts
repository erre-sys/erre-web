import {
  EnvironmentProviders,
  inject,
  makeEnvironmentProviders,
  provideAppInitializer,
} from '@angular/core';
import { provideOAuthClient } from 'angular-oauth2-oidc';
import { AppConfig } from '../config/app-config';
import { AuthService } from './auth.service';

/**
 * Where the access token goes: every API of the configuration, and nowhere else. Taken from the
 * configuration itself, so a new API gets the token without remembering to add it here.
 */
export function tokenUrls(config: AppConfig): string[] {
  return Object.values(config.api);
}

/** OIDC client; the access token is only sent to the APIs of erre, never to other hosts. */
export function provideAuth(config: AppConfig): EnvironmentProviders {
  return makeEnvironmentProviders([
    provideOAuthClient({
      resourceServer: {
        allowedUrls: tokenUrls(config),
        sendAccessToken: true,
      },
    }),
    provideAppInitializer(() => inject(AuthService).init()),
  ]);
}
