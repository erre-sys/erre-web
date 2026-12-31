import { defineConfig } from '@hey-api/openapi-ts';

/**
 * TypeScript types generated from the contracts of the APIs (openapi/*.yaml), so the front and the
 * APIs cannot drift apart unnoticed. Only types: the HTTP calls are Angular services with
 * HttpClient, so the token interceptor and the error handling stay in one place.
 */
export default defineConfig([
  {
    input: './openapi/inventory-api.yaml',
    output: 'src/app/api/generated/inventory',
    plugins: ['@hey-api/typescript'],
  },
  {
    input: './openapi/recipes-api.yaml',
    output: 'src/app/api/generated/recipes',
    plugins: ['@hey-api/typescript'],
  },
  {
    input: './openapi/business-api.yaml',
    output: 'src/app/api/generated/business',
    plugins: ['@hey-api/typescript'],
  },
  {
    input: './openapi/catalog-api.yaml',
    output: 'src/app/api/generated/catalog',
    plugins: ['@hey-api/typescript'],
  },
  {
    input: './openapi/sales-api.yaml',
    output: 'src/app/api/generated/sales',
    plugins: ['@hey-api/typescript'],
  },
]);
