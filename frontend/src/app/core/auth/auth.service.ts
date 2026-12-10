import { DOCUMENT } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import type { MeResponse } from '@obp/shared';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../api/api.service';
import { SupabaseService } from './supabase.service';

/** Respuesta de GET /api/auth/status. */
export interface AuthStatusResponse {
  /** El backend tiene configurado el OAuth propio de Google. */
  googleConfigured: boolean;
  /** El backend tiene configurado Supabase Auth (proveedor de identidad). */
  supabaseConfigured: boolean;
  /** Hay una cookie de sesión propia válida. */
  authenticated: boolean;
}

/**
 * idle: sin consultar · loading: consultando · online: el backend respondió · offline: no responde.
 */
export type ServerState = 'idle' | 'loading' | 'online' | 'offline';

/** Ruta interna a la que volver tras iniciar sesión. Nunca puede salir del propio sitio. */
const RETURN_URL_KEY = 'obp.auth.returnUrl';

/** Solo acepta rutas internas: evita redirecciones a otro origen guardadas por error o a mano. */
function safeReturnUrl(url: string | null): string | null {
  if (!url || !url.startsWith('/') || url.startsWith('//')) {
    return null;
  }
  return url;
}

/**
 * Estado de sesión y de conexión con el backend. Es la única fuente de verdad para la UI.
 * Supabase actúa como proveedor de identidad; el backend valida su token y emite la sesión
 * propia (cookie `obp_session`).
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiService);
  private readonly document = inject(DOCUMENT);
  private readonly supabase = inject(SupabaseService);

  private readonly serverState = signal<ServerState>('idle');
  private readonly statusState = signal<AuthStatusResponse | null>(null);
  private readonly userState = signal<MeResponse | null>(null);
  private readonly profileErrorState = signal(false);
  private readonly sessionErrorState = signal(false);
  private pending: Promise<void> | null = null;

  readonly server = this.serverState.asReadonly();
  readonly status = this.statusState.asReadonly();
  readonly me = this.userState.asReadonly();
  readonly profileError = this.profileErrorState.asReadonly();
  /** La sesión de Supabase existía pero el backend no la pudo canjear por la sesión propia. */
  readonly sessionError = this.sessionErrorState.asReadonly();
  readonly googleConfigured = computed(() => this.statusState()?.googleConfigured ?? false);
  /** El cliente de Supabase tiene URL y publishable key en `environment.ts`. */
  readonly supabaseConfigured = computed(() => this.supabase.isConfigured);
  /** Lo que el backend declara en `/api/auth/status`; null si aún no respondió. */
  readonly backendSupabaseConfigured = computed(
    () => this.statusState()?.supabaseConfigured ?? null,
  );
  /** Campos de `environment.ts` pendientes de rellenar. */
  readonly supabaseMissingConfig = this.supabase.missingConfig;
  readonly isAuthenticated = computed(() => this.userState() !== null);

  /**
   * Consulta `/api/auth/status`. Con cookie de sesión carga `/api/me`; si no la hay, intenta
   * canjear la sesión de Supabase con `POST /api/auth/supabase` (bearer) para dejar la cookie.
   * Las llamadas concurrentes comparten una sola ejecución.
   */
  refresh(): Promise<void> {
    if (!this.pending) {
      this.pending = this.load().finally(() => {
        this.pending = null;
      });
    }
    return this.pending;
  }

  /** Devuelve true si hay sesión. Si aún no se ha consultado, la consulta primero. */
  async ensureSession(): Promise<boolean> {
    if (this.userState() !== null) {
      return true;
    }
    await this.refresh();
    return this.userState() !== null;
  }

  googleLoginUrl(): string {
    return this.api.url('/api/auth/google/login');
  }

  /** URL de callback que Supabase usará tras autenticar con Google. */
  supabaseCallbackUrl(): string {
    return `${this.document.location.origin}/auth/callback`;
  }

  /**
   * Inicia sesión con Google. Con Supabase configurado delega en Supabase y guarda el destino.
   * Sin Supabase, conserva el flujo propio del backend solo si `googleConfigured` es true.
   * Devuelve true si el navegador va a salir hacia el proveedor de identidad.
   */
  async loginWithGoogle(returnUrl?: string): Promise<boolean> {
    const target = safeReturnUrl(returnUrl ?? null);
    if (target) {
      this.rememberReturnUrl(target);
    }

    if (this.supabase.isConfigured) {
      // Si el backend ya declaró que no tiene Supabase, el bridge respondería 503.
      if (this.backendSupabaseConfigured() === false) {
        return false;
      }
      return this.supabase.signInWithGoogle(this.supabaseCallbackUrl());
    }

    if (this.googleConfigured()) {
      this.document.location.assign(this.googleLoginUrl());
      return true;
    }

    return false;
  }

  /**
   * Completa el regreso de Supabase: reutiliza `refresh()` para canjear el token y deja la
   * cookie de sesión propia. Devuelve true si al terminar hay sesión.
   */
  async completeSupabaseLogin(): Promise<boolean> {
    await this.refresh();
    return this.isAuthenticated();
  }

  /**
   * Cierra la sesión de Supabase y la propia. Limpia el estado local aunque el backend
   * responda 401 (no había sesión que cerrar); devuelve false solo si falló la red.
   */
  async logout(): Promise<boolean> {
    // Primero se revoca en el servidor. Si la red falla, la cookie sigue viva y la UI debe
    // conservar la sesión en lugar de aparentar un cierre que no se ha producido.
    try {
      await firstValueFrom(this.api.post<null>('/api/auth/logout'));
    } catch (error) {
      if (!(error instanceof HttpErrorResponse && error.status === 401)) {
        return false;
      }
    }

    await this.supabase.signOut();
    this.clearSession();
    this.removeReturnUrl();
    return true;
  }

  /** Guarda el destino interno al que volver tras el login. */
  rememberReturnUrl(url: string): void {
    const safe = safeReturnUrl(url);
    if (!safe) {
      return;
    }
    try {
      this.document.defaultView?.sessionStorage.setItem(RETURN_URL_KEY, safe);
    } catch {
      // Sin sessionStorage el login funciona; solo se pierde el destino de vuelta.
    }
  }

  /** Lee el destino guardado sin borrarlo. */
  pendingReturnUrl(): string | null {
    try {
      return safeReturnUrl(
        this.document.defaultView?.sessionStorage.getItem(RETURN_URL_KEY) ?? null,
      );
    } catch {
      return null;
    }
  }

  /** Lee y borra el destino guardado. Lo usa la pantalla de callback. */
  consumeReturnUrl(): string | null {
    const url = this.pendingReturnUrl();
    this.removeReturnUrl();
    return url;
  }

  private removeReturnUrl(): void {
    try {
      this.document.defaultView?.sessionStorage.removeItem(RETURN_URL_KEY);
    } catch {
      // Nada que limpiar si el almacenamiento no está disponible.
    }
  }

  private async load(): Promise<void> {
    this.serverState.set('loading');
    this.sessionErrorState.set(false);

    let status: AuthStatusResponse;
    try {
      status = await firstValueFrom(this.api.get<AuthStatusResponse>('/api/auth/status'));
    } catch {
      this.statusState.set(null);
      this.clearSession();
      this.profileErrorState.set(false);
      this.serverState.set('offline');
      return;
    }

    this.statusState.set(status);
    this.serverState.set('online');

    if (status.authenticated) {
      await this.loadMe();
      return;
    }

    const bridged = await this.bridgeSupabaseSession();
    if (!bridged) {
      this.clearSession();
      this.profileErrorState.set(false);
    }
  }

  private async loadMe(): Promise<void> {
    try {
      const me = await firstValueFrom(this.api.get<MeResponse>('/api/me'));
      this.userState.set(me);
      this.profileErrorState.set(false);
    } catch {
      this.userState.set(null);
      this.profileErrorState.set(true);
    }
  }

  /**
   * Canjea el access token de Supabase por la sesión propia. Un 401 invalida la sesión de
   * Supabase para no reintentar con un token muerto; un 503 se conserva por ser configuración.
   */
  private async bridgeSupabaseSession(): Promise<boolean> {
    const token = await this.supabase.getAccessToken();
    if (!token) {
      return false;
    }

    try {
      const me = await firstValueFrom(
        this.api.postWithBearer<MeResponse>('/api/auth/supabase', token),
      );
      this.userState.set(me);
      this.profileErrorState.set(false);
      this.statusState.update((status) => (status ? { ...status, authenticated: true } : status));
      return true;
    } catch (error) {
      this.sessionErrorState.set(true);
      this.userState.set(null);
      if (error instanceof HttpErrorResponse && error.status === 401) {
        await this.supabase.signOut();
      }
      return false;
    }
  }

  private clearSession(): void {
    this.userState.set(null);
    this.statusState.update((status) => (status ? { ...status, authenticated: false } : status));
  }
}
