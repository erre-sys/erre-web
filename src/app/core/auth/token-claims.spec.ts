import { decodeClaims } from './token-claims';

function token(payload: object): string {
  const json = JSON.stringify(payload);
  const base64 = btoa(String.fromCharCode(...new TextEncoder().encode(json)));
  const base64url = base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `header.${base64url}.signature`;
}

describe('decodeClaims', () => {
  it('reads the username and the realm roles', () => {
    const claims = decodeClaims(
      token({ preferred_username: 'eromero', realm_access: { roles: ['ADMIN'] } }),
    );

    expect(claims.preferred_username).toBe('eromero');
    expect(claims.realm_access?.roles).toEqual(['ADMIN']);
  });

  it('keeps accents (UTF-8)', () => {
    expect(decodeClaims(token({ name: 'Eduardo Pérez' })).name).toBe('Eduardo Pérez');
  });

  it('returns no claims for a missing or broken token', () => {
    expect(decodeClaims(null)).toEqual({});
    expect(decodeClaims('not-a-jwt')).toEqual({});
    expect(decodeClaims('a.%%%.c')).toEqual({});
  });
});
