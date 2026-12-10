import { environment } from '../../../environments/environment';

/** URL base del backend para HTTP y Socket.IO. */
export function apiBaseUrl(): string {
  if (environment.apiUrl) {
    return environment.apiUrl;
  }
  // Sin puerto (build de producción): el backend se sirve en el mismo dominio, p. ej. en Netlify.
  if (!environment.apiPort) {
    return globalThis.location.origin;
  }
  const { protocol, hostname } = globalThis.location;
  return `${protocol}//${hostname}:${environment.apiPort}`;
}
