import { environment } from '../../../environments/environment';

/** URL base del backend para HTTP y Socket.IO. */
export function apiBaseUrl(): string {
  if (environment.apiUrl) {
    return environment.apiUrl;
  }
  const { protocol, hostname } = globalThis.location;
  return `${protocol}//${hostname}:${environment.apiPort}`;
}
