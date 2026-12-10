import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { MeResponse } from '@obp/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiBaseUrl } from '../api/api-url';
import { AuthService, type AuthStatusResponse } from './auth.service';
import { SupabaseService } from './supabase.service';

const ME: MeResponse = {
  user: {
    id: 'user-1',
    displayName: 'Luffy',
    email: 'luffy@example.com',
    avatarUrl: null,
  },
  stats: { wins: 3, losses: 1, draws: 0, matchesPlayed: 4 },
  unlockedCharacterIds: ['monkey-d-luffy'],
};

interface FakeSupabase {
  isConfigured: boolean;
  missingConfig: readonly string[];
  token: string | null;
  signInWithGoogle: (redirectTo: string) => Promise<boolean>;
  getAccessToken: () => Promise<string | null>;
  signOut: () => Promise<boolean>;
}

function status(overrides: Partial<AuthStatusResponse> = {}): AuthStatusResponse {
  return { googleConfigured: false, supabaseConfigured: true, authenticated: false, ...overrides };
}

function setup(options: { configured?: boolean; token?: string | null } = {}) {
  const supabase: FakeSupabase = {
    isConfigured: options.configured ?? true,
    missingConfig: [],
    token: options.token ?? null,
    signInWithGoogle: vi.fn(async (_redirectTo: string) => true),
    getAccessToken: vi.fn(async () => supabase.token),
    signOut: vi.fn(async () => {
      supabase.token = null;
      return true;
    }),
  };

  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: SupabaseService, useValue: supabase },
    ],
  });

  return {
    supabase,
    http: TestBed.inject(HttpTestingController),
    auth: TestBed.inject(AuthService),
  };
}

/** Deja avanzar las promesas internas sin depender de temporizadores del navegador. */
function settle(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

const statusUrl = `${apiBaseUrl()}/api/auth/status`;
const bridgeUrl = `${apiBaseUrl()}/api/auth/supabase`;
const meUrl = `${apiBaseUrl()}/api/me`;
const logoutUrl = `${apiBaseUrl()}/api/auth/logout`;

describe('AuthService', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    sessionStorage.clear();
  });

  it('carga el perfil cuando ya hay cookie de sesión', async () => {
    const { auth, http } = setup();

    const pending = auth.refresh();
    http.expectOne(statusUrl).flush(status({ authenticated: true }));
    await settle();
    http.expectOne(meUrl).flush(ME);
    await pending;

    expect(auth.server()).toBe('online');
    expect(auth.isAuthenticated()).toBe(true);
    expect(auth.me()).toEqual(ME);
    http.verify();
  });

  it('canjea el token de Supabase por la sesión propia con bearer y cookie', async () => {
    const { auth, http } = setup({ token: 'token-supabase' });

    const pending = auth.refresh();
    http.expectOne(statusUrl).flush(status());
    await settle();

    const bridge = http.expectOne(bridgeUrl);
    expect(bridge.request.method).toBe('POST');
    expect(bridge.request.headers.get('Authorization')).toBe('Bearer token-supabase');
    expect(bridge.request.withCredentials).toBe(true);
    bridge.flush(ME);
    await pending;

    expect(auth.isAuthenticated()).toBe(true);
    expect(auth.me()).toEqual(ME);
    expect(auth.sessionError()).toBe(false);
    http.verify();
  });

  it('no llama al bridge cuando no hay sesión de Supabase', async () => {
    const { auth, http } = setup({ token: null });

    const pending = auth.refresh();
    http.expectOne(statusUrl).flush(status());
    await pending;

    expect(auth.isAuthenticated()).toBe(false);
    http.expectNone(bridgeUrl);
    http.verify();
  });

  it('descarta la sesión de Supabase y marca error con 401 en el bridge', async () => {
    const { auth, http, supabase } = setup({ token: 'token-caducado' });

    const pending = auth.refresh();
    http.expectOne(statusUrl).flush(status());
    await settle();
    http
      .expectOne(bridgeUrl)
      .flush(
        { error: 'INVALID_SUPABASE_TOKEN', message: 'Token inválido' },
        { status: 401, statusText: 'Unauthorized' },
      );
    await pending;

    expect(auth.isAuthenticated()).toBe(false);
    expect(auth.sessionError()).toBe(true);
    expect(supabase.signOut).toHaveBeenCalledTimes(1);
    http.verify();
  });

  it('conserva la sesión de Supabase si el backend responde 503 de configuración', async () => {
    const { auth, http, supabase } = setup({ token: 'token-valido' });

    const pending = auth.refresh();
    http.expectOne(statusUrl).flush(status());
    await settle();
    http
      .expectOne(bridgeUrl)
      .flush(
        { error: 'SUPABASE_NOT_CONFIGURED', message: 'Sin configurar' },
        { status: 503, statusText: 'Service Unavailable' },
      );
    await pending;

    expect(auth.isAuthenticated()).toBe(false);
    expect(auth.sessionError()).toBe(true);
    expect(supabase.signOut).not.toHaveBeenCalled();
    http.verify();
  });

  it('marca el servidor como offline cuando /api/auth/status falla', async () => {
    const { auth, http } = setup({ token: 'token-supabase' });

    const pending = auth.refresh();
    http.expectOne(statusUrl).flush(null, { status: 0, statusText: 'Unknown Error' });
    await pending;

    expect(auth.server()).toBe('offline');
    expect(auth.isAuthenticated()).toBe(false);
    http.expectNone(bridgeUrl);
    http.verify();
  });

  it('cierra Supabase y limpia el estado aunque el backend responda 401', async () => {
    const { auth, http, supabase } = setup({ token: 'token-supabase' });

    const pendingLogin = auth.refresh();
    http.expectOne(statusUrl).flush(status());
    await settle();
    http.expectOne(bridgeUrl).flush(ME);
    await pendingLogin;
    expect(auth.isAuthenticated()).toBe(true);

    const pendingLogout = auth.logout();
    await settle();
    http
      .expectOne(logoutUrl)
      .flush(
        { error: 'UNAUTHENTICATED', message: 'Sin sesión' },
        { status: 401, statusText: 'Unauthorized' },
      );

    await expect(pendingLogout).resolves.toBe(true);
    expect(supabase.signOut).toHaveBeenCalledTimes(1);
    expect(auth.isAuthenticated()).toBe(false);
    http.verify();
  });

  it('devuelve false al cerrar sesión si la red falla', async () => {
    const { auth, http } = setup();

    const pendingLogout = auth.logout();
    await settle();
    http.expectOne(logoutUrl).flush(null, { status: 0, statusText: 'Unknown Error' });

    await expect(pendingLogout).resolves.toBe(false);
    http.verify();
  });

  it('delega el login en Supabase con la URL de callback y guarda el destino', async () => {
    const { auth, supabase } = setup();

    const started = await auth.loginWithGoogle('/profile');

    expect(started).toBe(true);
    expect(supabase.signInWithGoogle).toHaveBeenCalledWith(`${location.origin}/auth/callback`);
    expect(auth.pendingReturnUrl()).toBe('/profile');
  });

  it('no inicia nada si no hay Supabase ni Google propio configurado', async () => {
    const { auth } = setup({ configured: false });

    await expect(auth.loginWithGoogle('/play/online')).resolves.toBe(false);
  });

  it('completa el login de Supabase cuando el bridge funciona', async () => {
    const { auth, http } = setup({ token: 'token-supabase' });

    const pending = auth.completeSupabaseLogin();
    http.expectOne(statusUrl).flush(status());
    await settle();
    http.expectOne(bridgeUrl).flush(ME);

    await expect(pending).resolves.toBe(true);
    expect(auth.isAuthenticated()).toBe(true);
    http.verify();
  });

  it('completa el login con false cuando no hay sesión que canjear', async () => {
    const { auth, http } = setup({ token: null });

    const pending = auth.completeSupabaseLogin();
    http.expectOne(statusUrl).flush(status());

    await expect(pending).resolves.toBe(false);
    http.verify();
  });

  it('solo guarda y consume rutas internas como returnUrl', () => {
    const { auth } = setup();

    auth.rememberReturnUrl('https://sitio-externo.example/robo');
    expect(auth.pendingReturnUrl()).toBeNull();

    auth.rememberReturnUrl('//sitio-externo.example/robo');
    expect(auth.pendingReturnUrl()).toBeNull();

    auth.rememberReturnUrl('/stats');
    expect(auth.pendingReturnUrl()).toBe('/stats');
    expect(auth.consumeReturnUrl()).toBe('/stats');
    expect(auth.pendingReturnUrl()).toBeNull();
  });
});
