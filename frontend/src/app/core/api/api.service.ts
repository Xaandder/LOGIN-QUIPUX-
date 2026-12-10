import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { apiBaseUrl } from './api-url';

/** Cliente HTTP único para la API REST: siempre envía cookies y usa la URL base del backend. */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  /** URL absoluta de una ruta de la API. La ruta debe empezar por /api/. */
  url(path: string): string {
    if (!path.startsWith('/api/')) {
      throw new Error(`Ruta de API no válida: ${path}`);
    }
    return `${apiBaseUrl()}${path}`;
  }

  get<T>(path: string): Observable<T> {
    return this.http.get<T>(this.url(path), { withCredentials: true });
  }

  post<T>(path: string, body: unknown = null): Observable<T> {
    return this.http.post<T>(this.url(path), body, { withCredentials: true });
  }

  /**
   * POST autenticado con `Authorization: Bearer`. Mantiene `withCredentials` para que el
   * backend pueda dejar la cookie de sesión propia en la respuesta.
   */
  postWithBearer<T>(path: string, token: string, body: unknown = null): Observable<T> {
    if (!token) {
      throw new Error('Token de acceso vacío.');
    }
    return this.http.post<T>(this.url(path), body, {
      withCredentials: true,
      headers: { Authorization: `Bearer ${token}` },
    });
  }
}
