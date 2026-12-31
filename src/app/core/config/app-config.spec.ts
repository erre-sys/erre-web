import { loadAppConfig } from './app-config';

describe('loadAppConfig', () => {
  afterEach(() => vi.unstubAllGlobals());

  function respond(status: number, body: unknown): void {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: status === 200, status, json: () => Promise.resolve(body) }),
    );
  }

  it('returns a complete configuration', async () => {
    const config = {
      auth: { issuer: 'https://auth.example/realms/erre', clientId: 'erre-web' },
      api: {
        inventory: '/api/v1/inventario',
        business: '/api/v1/negocio',
        recipes: '/api/v1/recetas',
        catalog: '/api/v1/catalogo',
        sales: '/api/v1/ventas',
      },
    };
    respond(200, config);

    await expect(loadAppConfig()).resolves.toEqual(config);
  });

  it('fails when the file is missing', async () => {
    respond(404, null);

    await expect(loadAppConfig()).rejects.toThrow('HTTP 404');
  });

  it('fails when a field is missing', async () => {
    respond(200, { auth: { issuer: 'x' }, api: {} });

    await expect(loadAppConfig()).rejects.toThrow('Incomplete configuration');
  });

  it('fails without the path of the recipes API', async () => {
    respond(200, {
      auth: { issuer: 'https://auth.example/realms/erre', clientId: 'erre-web' },
      api: { inventory: '/api/v1/inventario', business: '/api/v1/negocio' },
    });

    await expect(loadAppConfig()).rejects.toThrow('Incomplete configuration');
  });

  it('fails without the path of the business API', async () => {
    respond(200, {
      auth: { issuer: 'https://auth.example/realms/erre', clientId: 'erre-web' },
      api: { inventory: '/api/v1/inventario' },
    });

    await expect(loadAppConfig()).rejects.toThrow('Incomplete configuration');
  });
});
