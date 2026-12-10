import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/*
 * Pruebas con `fetch` mockeado: no hay red real ni credenciales de Supabase.
 * La URL y la clave de abajo son ficticias y solo existen en este proceso.
 */
const ENV = vi.hoisted(() => {
  process.env['SUPABASE_URL'] = 'https://test-project.supabase.co';
  process.env['SUPABASE_PUBLISHABLE_KEY'] = 'sb_publishable_test_ficticia';
  return {
    url: 'https://test-project.supabase.co',
    key: 'sb_publishable_test_ficticia',
  };
});

import {
  MAX_SUPABASE_TOKEN_LENGTH,
  readBearerToken,
  verifySupabaseAccessToken,
} from './supabase.js';

const fetchMock = vi.fn();

function jsonResponse(payload: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => payload,
  } as unknown as Response;
}

function userPayload(overrides: Record<string, unknown> = {}, metadata: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'supa-user-1',
    email: 'luffy@example.test',
    email_confirmed_at: '2026-01-01T00:00:00.000Z',
    identities: [
      {
        provider: 'google',
        provider_id: 'google-sub-1',
        identity_data: { sub: 'google-sub-1' },
      },
    ],
    user_metadata: {
      sub: 'google-sub-1',
      full_name: 'Monkey D. Luffy',
      avatar_url: 'https://example.test/luffy.png',
      ...metadata,
    },
    ...overrides,
  };
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('readBearerToken', () => {
  it('extrae el token de una cabecera Bearer sin importar mayúsculas', () => {
    expect(readBearerToken('Bearer token-123')).toBe('token-123');
    expect(readBearerToken('bearer token-123')).toBe('token-123');
    expect(readBearerToken('  Bearer   token-123  ')).toBe('token-123');
  });

  it('devuelve null sin cabecera, con otro esquema o con token vacío', () => {
    expect(readBearerToken(undefined)).toBeNull();
    expect(readBearerToken('')).toBeNull();
    expect(readBearerToken('Basic dXNlcjpwYXNz')).toBeNull();
    expect(readBearerToken('Bearer')).toBeNull();
    expect(readBearerToken('Bearer    ')).toBeNull();
  });
});

describe('verifySupabaseAccessToken con configuración', () => {
  it('valida el token contra /auth/v1/user y devuelve la identidad tipada', async () => {
    fetchMock.mockResolvedValue(jsonResponse(userPayload()));

    const identity = await verifySupabaseAccessToken('token-valido');

    expect(identity).toEqual({
      supabaseUserId: 'supa-user-1',
      email: 'luffy@example.test',
      displayName: 'Monkey D. Luffy',
      avatarUrl: 'https://example.test/luffy.png',
      googleSub: 'google-sub-1',
    });
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${ENV.url}/auth/v1/user`);
    expect(init.method).toBe('GET');
    expect(init.headers).toMatchObject({
      apikey: ENV.key,
      authorization: 'Bearer token-valido',
    });
    expect(init.signal).toBeDefined();
  });

  it('acepta `sub` como id y usa name/picture/provider_id como respaldo', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        sub: 'supa-user-2',
        email: 'zoro@example.test',
        email_confirmed_at: '2026-01-01T00:00:00.000Z',
        identities: [{ provider: 'google', provider_id: 'google-sub-2' }],
        user_metadata: { name: 'Zoro', picture: 'https://example.test/zoro.png', provider_id: 'google-sub-2' },
      }),
    );

    await expect(verifySupabaseAccessToken('token')).resolves.toEqual({
      supabaseUserId: 'supa-user-2',
      email: 'zoro@example.test',
      displayName: 'Zoro',
      avatarUrl: 'https://example.test/zoro.png',
      googleSub: 'google-sub-2',
    });
  });

  it('usa la parte local del email si no hay nombre en los metadatos', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        id: 'supa-user-3',
        email: 'nami@example.test',
        email_confirmed_at: '2026-01-01T00:00:00.000Z',
        user_metadata: {},
      }),
    );

    await expect(verifySupabaseAccessToken('token')).resolves.toMatchObject({
      displayName: 'nami',
      avatarUrl: null,
      googleSub: null,
    });
  });

  it('rechaza un 401 de Supabase', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: 'invalid token' }, 401));
    await expect(verifySupabaseAccessToken('token-caducado')).resolves.toBeNull();
  });

  it('rechaza un 403 de Supabase', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ message: 'forbidden' }, 403));
    await expect(verifySupabaseAccessToken('token-ajeno')).resolves.toBeNull();
  });

  it('rechaza una respuesta que no es JSON', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => {
        throw new SyntaxError('Unexpected token < in JSON');
      },
    } as unknown as Response);
    await expect(verifySupabaseAccessToken('token')).resolves.toBeNull();
  });

  it('rechaza un cuerpo sin id o sin email', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ email: 'sin-id@example.test' }));
    await expect(verifySupabaseAccessToken('token')).resolves.toBeNull();

    fetchMock.mockResolvedValueOnce(jsonResponse({ id: 'sin-email' }));
    await expect(verifySupabaseAccessToken('token')).resolves.toBeNull();

    fetchMock.mockResolvedValueOnce(jsonResponse(null));
    await expect(verifySupabaseAccessToken('token')).resolves.toBeNull();
  });

  it('rechaza una respuesta con email vacío', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ id: 'supa-1', email: '   ' }));
    await expect(verifySupabaseAccessToken('token')).resolves.toBeNull();
  });

  it('rechaza un email no confirmado y no usa user_metadata para vincular la cuenta', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ id: 'supa-1', email: 'sin-confirmar@example.test', user_metadata: { sub: 'google-robo' } }),
    );
    await expect(verifySupabaseAccessToken('token')).resolves.toBeNull();

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        id: 'supa-2',
        email: 'confirmado@example.test',
        email_confirmed_at: '2026-01-01T00:00:00.000Z',
        user_metadata: { sub: 'google-robo' },
        identities: [{ provider: 'email', provider_id: 'no-google' }],
      }),
    );
    await expect(verifySupabaseAccessToken('token')).resolves.toMatchObject({
      supabaseUserId: 'supa-2',
      googleSub: null,
    });
  });

  it('devuelve null si la red falla', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));
    await expect(verifySupabaseAccessToken('token')).resolves.toBeNull();
  });

  it('devuelve null si la petición expira (timeout)', async () => {
    fetchMock.mockRejectedValue(Object.assign(new Error('The operation was aborted'), { name: 'TimeoutError' }));
    await expect(verifySupabaseAccessToken('token')).resolves.toBeNull();
  });

  it('rechaza un token vacío o demasiado largo sin llamar a Supabase', async () => {
    await expect(verifySupabaseAccessToken('')).resolves.toBeNull();
    await expect(verifySupabaseAccessToken('   ')).resolves.toBeNull();
    await expect(verifySupabaseAccessToken('a'.repeat(MAX_SUPABASE_TOKEN_LENGTH + 1))).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('verifySupabaseAccessToken sin configuración', () => {
  it('devuelve null sin llamar a fetch', async () => {
    vi.resetModules();
    vi.stubEnv('SUPABASE_URL', '');
    vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', '');
    const fresh = await import('./supabase.js');

    await expect(fresh.verifySupabaseAccessToken('token')).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();

    // Restaura el registro de módulos para que el resto del archivo use la configuración normal.
    vi.resetModules();
    vi.unstubAllEnvs();
    process.env['SUPABASE_URL'] = ENV.url;
    process.env['SUPABASE_PUBLISHABLE_KEY'] = ENV.key;
  });
});
