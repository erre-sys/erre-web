import { defineConfig } from '@hey-api/openapi-ts';

/**
 * TypeScript types generated from the inventory contract (openapi/inventory-api.yaml), so the
 * front and the API cannot drift apart unnoticed. Only types: the HTTP calls are Angular services
 * with HttpClient, so the token interceptor and the error handling stay in one place.
 */
export default defineConfig({
  input: './openapi/inventory-api.yaml',
  output: 'src/app/api/generated/inventory',
  plugins: ['@hey-api/typescript'],
});
