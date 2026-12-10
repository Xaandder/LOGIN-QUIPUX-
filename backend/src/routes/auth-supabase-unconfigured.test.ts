import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer, type Server } from 'node:http';
import { createApp } from '../app.js';

/*
 * Sin SUPABASE_URL ni SUPABASE_PUBLISHABLE_KEY: el endpoint debe responder 503
 * y no simular ningún inicio de sesión.
 */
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

describe('POST /api/auth/supabase sin configuración', () => {
  it('responde 503 SUPABASE_NOT_CONFIGURED aunque llegue un bearer', async () => {
    const res = await fetch(`${base}/api/auth/supabase`, {
      method: 'POST',
      headers: { authorization: 'Bearer cualquier-token' },
    });
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ error: 'SUPABASE_NOT_CONFIGURED' });
    expect(res.headers.getSetCookie()).toHaveLength(0);
  });

  it('el estado indica Supabase no configurado', async () => {
    const res = await fetch(`${base}/api/auth/status`);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ supabaseConfigured: false });
  });

  it('mantiene Google propio como fallback (503 GOOGLE_NOT_CONFIGURED sin credenciales)', async () => {
    const res = await fetch(`${base}/api/auth/google/login`, { redirect: 'manual' });
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ error: 'GOOGLE_NOT_CONFIGURED' });
  });
});
