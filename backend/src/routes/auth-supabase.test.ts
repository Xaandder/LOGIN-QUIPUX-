import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createServer, type Server } from 'node:http';
import type { MeResponse } from '@obp/shared';

/*
 * Flujo HTTP con dobles: Supabase (`fetch`) y la persistencia se sustituyen.
 * No hay red real, ni base de datos, ni credenciales. La URL y claves son ficticias.
 */
const doubles = vi.hoisted(() => {
  process.env['SUPABASE_URL'] = 'https://test-project.supabase.co';
  process.env['SUPABASE_PUBLISHABLE_KEY'] = 'sb_publishable_test_ficticia';
  process.env['DATABASE_URL'] = 'postgresql://test:test@127.0.0.1:5432/test?schema=public';
  return {
    upsertSupabaseUser: vi.fn(),
    findMe: vi.fn(),
  };
});

vi.mock('../persistence/users.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../persistence/users.js')>()),
  upsertSupabaseUser: doubles.upsertSupabaseUser,
  findMe: doubles.findMe,
}));

import { createApp } from '../app.js';
import { verifySessionToken } from '../auth/session.js';

const realFetch = globalThis.fetch;
const fetchMock = vi.fn();

const SUPABASE_USER = {
  id: 'supa-user-1',
  email: 'luffy@example.test',
  email_confirmed_at: '2026-01-01T00:00:00.000Z',
  identities: [{ provider: 'google', provider_id: 'google-sub-1' }],
  user_metadata: {
    sub: 'google-sub-1',
    full_name: 'Monkey D. Luffy',
    avatar_url: 'https://example.test/luffy.png',
  },
};

const ME: MeResponse = {
  user: {
    id: 'user-supa-1',
    email: 'luffy@example.test',
    displayName: 'Monkey D. Luffy',
    avatarUrl: 'https://example.test/luffy.png',
  },
  stats: { wins: 0, losses: 0, draws: 0, matchesPlayed: 0 },
  unlockedCharacterIds: ['monkey-d-luffy'],
};

let server: Server;
let base: string;

beforeAll(async () => {
  server = createServer(createApp());
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Sin puerto para las pruebas.');
  }
  base = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  doubles.upsertSupabaseUser.mockReset();
  doubles.findMe.mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Las peticiones de la prueba usan el fetch real aunque el global esté mockeado. */
function request(path: string, init: RequestInit = {}): Promise<Response> {
  return realFetch(`${base}${path}`, init);
}

function supabaseResponse(payload: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => payload,
  } as unknown as Response;
}

function setCookieValue(res: Response, name: string): string | null {
  for (const header of res.headers.getSetCookie()) {
    if (header.startsWith(`${name}=`)) {
      return header.slice(name.length + 1).split(';')[0] ?? '';
    }
  }
  return null;
}

function postSupabase(headers: Record<string, string> = {}): Promise<Response> {
  return request('/api/auth/supabase', { method: 'POST', headers });
}

describe('GET /api/auth/status con Supabase', () => {
  it('informa de Supabase configurado y Google no configurado', async () => {
    const res = await request('/api/auth/status');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      googleConfigured: false,
      supabaseConfigured: true,
      authenticated: false,
    });
  });
});

describe('POST /api/auth/supabase', () => {
  it('con token válido emite la cookie obp_session y devuelve MeResponse', async () => {
    fetchMock.mockResolvedValue(supabaseResponse(SUPABASE_USER));
    doubles.upsertSupabaseUser.mockResolvedValue('user-supa-1');
    doubles.findMe.mockResolvedValue(ME);

    const res = await postSupabase({ authorization: 'Bearer token-de-supabase' });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(ME);
    expect(doubles.upsertSupabaseUser).toHaveBeenCalledWith({
      supabaseUserId: 'supa-user-1',
      email: 'luffy@example.test',
      displayName: 'Monkey D. Luffy',
      avatarUrl: 'https://example.test/luffy.png',
      googleSub: 'google-sub-1',
    });
    expect(doubles.findMe).toHaveBeenCalledWith('user-supa-1');

    const session = setCookieValue(res, 'obp_session');
    expect(session).not.toBeNull();
    expect(verifySessionToken(session ?? '')).toBe('user-supa-1');
    const header = res.headers.getSetCookie().find((value) => value.startsWith('obp_session=')) ?? '';
    expect(header).toMatch(/HttpOnly/i);
    expect(header).toMatch(/SameSite=Lax/i);
    expect(header).toMatch(/Path=\//);
  });

  it('sin token responde 401 INVALID_SUPABASE_TOKEN sin llamar a Supabase', async () => {
    const res = await postSupabase();
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ error: 'INVALID_SUPABASE_TOKEN' });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(doubles.upsertSupabaseUser).not.toHaveBeenCalled();
  });

  it('ignora un token enviado en el cuerpo: exige Authorization Bearer', async () => {
    const res = await request('/api/auth/supabase', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ access_token: 'token-de-supabase' }),
    });
    expect(res.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('con token inválido o expirado responde 401 y no crea sesión', async () => {
    fetchMock.mockResolvedValue(supabaseResponse({ message: 'invalid JWT' }, 401));

    const res = await postSupabase({ authorization: 'Bearer token-caducado' });

    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ error: 'INVALID_SUPABASE_TOKEN' });
    expect(setCookieValue(res, 'obp_session')).toBeNull();
    expect(doubles.upsertSupabaseUser).not.toHaveBeenCalled();
  });

  it('con una respuesta de Supabase incompleta responde 401', async () => {
    fetchMock.mockResolvedValue(supabaseResponse({ id: 'supa-1' }));

    const res = await postSupabase({ authorization: 'Bearer token' });

    expect(res.status).toBe(401);
    expect(doubles.upsertSupabaseUser).not.toHaveBeenCalled();
  });
});

describe('GET /api/me con Authorization Bearer', () => {
  it('con bearer válido valida Supabase, vincula el usuario y devuelve MeResponse', async () => {
    fetchMock.mockResolvedValue(supabaseResponse(SUPABASE_USER));
    doubles.upsertSupabaseUser.mockResolvedValue('user-supa-1');
    doubles.findMe.mockResolvedValue(ME);

    const res = await request('/api/me', { headers: { authorization: 'Bearer token-de-supabase' } });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(ME);
    expect(doubles.upsertSupabaseUser).toHaveBeenCalledOnce();
    expect(doubles.findMe).toHaveBeenCalledWith('user-supa-1');
  });

  it('con bearer inválido responde 401 sin tocar la persistencia', async () => {
    fetchMock.mockResolvedValue(supabaseResponse({ message: 'forbidden' }, 403));

    const res = await request('/api/me', { headers: { authorization: 'Bearer token-invalido' } });

    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ error: 'UNAUTHENTICATED' });
    expect(doubles.upsertSupabaseUser).not.toHaveBeenCalled();
    expect(doubles.findMe).not.toHaveBeenCalled();
  });

  it('sin bearer ni cookie responde 401', async () => {
    const res = await request('/api/me');
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ error: 'UNAUTHENTICATED' });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
