import { InjectionToken } from '@angular/core';

/**
 * Runtime configuration, read from /config.json before the app starts. The same image runs in
 * every environment and every business: only this file changes (a ConfigMap in the cluster).
 */
export interface AppConfig {
  auth: {
    /** Keycloak realm URL, for example https://auth.dev.erre.cloud/realms/erre */
    issuer: string;
    /** Public client with PKCE (no secret). */
    clientId: string;
  };
  api: {
    /** Public path of the inventory API; the Ingress strips it (StripPrefix). */
    inventory: string;
    /** Public path of the business API (brand of the business). */
    business: string;
    /** Public path of the recipes API (recipes, costing, batches). */
    recipes: string;
    /** Public path of the catalog API (the dishes that are sold, their prices and extras). */
    catalog: string;
    /** Public path of the sales API (orders, payments, customers). */
    sales: string;
  };
}

export const APP_CONFIG = new InjectionToken<AppConfig>('APP_CONFIG');

/** Loads and checks the configuration; fails loudly if a field is missing. */
export async function loadAppConfig(url = '/config.json'): Promise<AppConfig> {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) {
    throw new Error(`Cannot load ${url}: HTTP ${response.status}`);
  }
  const config = (await response.json()) as AppConfig;
  if (
    !config?.auth?.issuer ||
    !config.auth.clientId ||
    !config.api?.inventory ||
    !config.api.business ||
    !config.api.recipes ||
    !config.api.catalog ||
    !config.api.sales
  ) {
    throw new Error(`Incomplete configuration in ${url}`);
  }
  return config;
}
