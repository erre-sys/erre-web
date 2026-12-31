import { AppConfig } from '../config/app-config';
import { tokenUrls } from './provide-auth';

describe('tokenUrls', () => {
  it('sends the token to every API of erre, and only to them', () => {
    const config: AppConfig = {
      auth: { issuer: 'https://auth.dev.erre.cloud/realms/erre', clientId: 'erre-web' },
      api: {
        inventory: '/api/v1/inventario',
        business: '/api/v1/negocio',
        recipes: '/api/v1/recetas',
        catalog: '/api/v1/catalogo',
        sales: '/api/v1/ventas',
      },
    };

    expect(tokenUrls(config)).toEqual([
      '/api/v1/inventario',
      '/api/v1/negocio',
      '/api/v1/recetas',
      '/api/v1/catalogo',
      '/api/v1/ventas',
    ]);
    expect(tokenUrls(config)).not.toContain(config.auth.issuer);
  });
});
