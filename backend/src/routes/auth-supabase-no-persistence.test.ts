import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createServer, type Server } from 'node:http';

/*
 * Supabase configurado, pero sin DATABASE_URL: el token es válido y, aun así,
 * el backend no puede crear la sesión de API porque no hay persistencia.
 */
const ENV = vi.hoisted(() => {
  process.env['SUPABASE_URL'] = 'https://test-project.supabase.co';
  process.env['SUPABASE_PUBLISHABLE_KEY'] = 'sb_publishable_test_ficticia';
  delete process.env['DATABASE_URL'];
  return { url: 'https://test-project.supabase.co' };
});

import { createApp } from '../app.js';

const realFetch = globalThis.fetch;
const fetchMock = vi.fn();

function supabaseResponse(payload: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => payload,
  } as unknown as Response;
}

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
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('POST /api/auth/supabase con token válido y sin persistencia', () => {
  it('responde 503 PERSISTENCE_NOT_CONFIGURED y no emite cookie', async () => {
    fetchMock.mockResolvedValue(
      supabaseResponse({ id: 'supa-1', email: 'luffy@example.test', email_confirmed_at: '2026-01-01T00:00:00.000Z', user_metadata: {} }),
    );

    const res = await realFetch(`${base}/api/auth/supabase`, {
      method: 'POST',
      headers: { authorization: 'Bearer token-valido' },
    });

    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ error: 'PERSISTENCE_NOT_CONFIGURED' });
    expect(res.headers.getSetCookie()).toHaveLength(0);
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(ENV.url).toBe('https://test-project.supabase.co');
  });
});
