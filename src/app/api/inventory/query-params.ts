import { HttpHeaders, HttpParams } from '@angular/common/http';

/** PATCH bodies are JSON Merge Patch (RFC 7396), as the contract requires. */
export const MERGE_PATCH = new HttpHeaders({ 'Content-Type': 'application/merge-patch+json' });

/**
 * Query parameters with only the fields that have a value (empty filters are not sent), leaving out
 * the given keys (fields of the list state that the endpoint does not take).
 */
export function queryParams(query: object, omit: string[] = []): HttpParams {
  let params = new HttpParams();
  for (const [key, value] of Object.entries(query)) {
    if (!omit.includes(key) && value !== undefined && value !== null && value !== '') {
      params = params.set(key, String(value));
    }
  }
  return params;
}
