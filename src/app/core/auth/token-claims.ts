/** Claims of a Keycloak access token that the front uses. */
export interface TokenClaims {
  preferred_username?: string;
  name?: string;
  realm_access?: { roles?: string[] };
}

/**
 * Reads the payload of a JWT without validating it: the API validates every token, the front only
 * uses it to show the user and hide what their roles cannot do.
 */
export function decodeClaims(token: string | null | undefined): TokenClaims {
  const payload = token?.split('.')[1];
  if (!payload) {
    return {};
  }
  try {
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes)) as TokenClaims;
  } catch {
    return {};
  }
}
