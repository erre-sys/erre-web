import { Injectable, computed, inject, signal } from '@angular/core';
import { OAuthService } from 'angular-oauth2-oidc';
import { APP_CONFIG } from '../config/app-config';
import { decodeClaims } from './token-claims';

/**
 * Login with Keycloak: OIDC authorization code flow with PKCE (public client, no secret). The
 * whole backoffice needs a session, so without a valid token it redirects to the login page.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly oauth = inject(OAuthService);
  private readonly config = inject(APP_CONFIG);
  private readonly accessToken = signal<string | null>(null);

  private readonly claims = computed(() => decodeClaims(this.accessToken()));

  /** Username shown in the header. */
  readonly username = computed(() => this.claims().name ?? this.claims().preferred_username ?? '');

  /** Realm roles (ADMIN, CAJERO, VENDEDOR); the API checks them again on every call. */
  readonly roles = computed(() => this.claims().realm_access?.roles ?? []);

  readonly loggedIn = computed(() => this.accessToken() !== null);

  /** Runs before the app starts: completes a login coming back from Keycloak, or starts one. */
  async init(): Promise<void> {
    this.oauth.configure({
      issuer: this.config.auth.issuer,
      clientId: this.config.auth.clientId,
      redirectUri: window.location.origin + '/',
      postLogoutRedirectUri: window.location.origin + '/',
      responseType: 'code',
      scope: 'openid profile email',
      useSilentRefresh: false,
    });
    this.oauth.events.subscribe(() => this.refreshToken());
    this.oauth.setupAutomaticSilentRefresh();
    await this.oauth.loadDiscoveryDocumentAndTryLogin();
    this.refreshToken();
    if (!this.oauth.hasValidAccessToken()) {
      this.oauth.initCodeFlow();
    }
  }

  hasRole(role: string): boolean {
    return this.roles().includes(role);
  }

  logout(): void {
    this.oauth.logOut();
  }

  private refreshToken(): void {
    this.accessToken.set(this.oauth.hasValidAccessToken() ? this.oauth.getAccessToken() : null);
  }
}
