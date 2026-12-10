import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Server } from 'node:http';
import { createServer } from 'node:http';
import { createApp } from '../app.js';

let server: Server;
let base: string;

beforeAll(async () => {
  server = createServer(createApp());
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('No se pudo obtener el puerto de prueba.');
  }
  base = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe('API REST', () => {
  it('GET /api/health responde 200', async () => {
    const res = await fetch(`${base}/api/health`);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ status: 'ok' });
  });

  it('GET /api/characters devuelve los 12 personajes con sus victorias', async () => {
    const res = await fetch(`${base}/api/characters`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { characters: { character: { id: string }; requiredWins: number }[] };
    expect(body.characters).toHaveLength(12);
    expect(body.characters[0]?.requiredWins).toBe(0);
    expect(body.characters.some((entry) => entry.requiredWins === 3)).toBe(true);
  });

  it('GET /api/auth/status informa de Google y Supabase no configurados', async () => {
    const res = await fetch(`${base}/api/auth/status`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      googleConfigured: false,
      supabaseConfigured: false,
      authenticated: false,
    });
  });

  it('GET /api/auth/google/login responde 503 sin credenciales y no simula login', async () => {
    const res = await fetch(`${base}/api/auth/google/login`, { redirect: 'manual' });
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ error: 'GOOGLE_NOT_CONFIGURED' });
    expect(res.headers.get('set-cookie')).toBeNull();
  });

  it('GET /api/me responde 401 sin sesión', async () => {
    const res = await fetch(`${base}/api/me`);
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ error: 'UNAUTHENTICATED' });
  });

  it('GET /api/me con una cookie manipulada responde 401', async () => {
    const res = await fetch(`${base}/api/me`, {
      headers: { cookie: 'obp_session=esto.no.es.un.jwt' },
    });
    expect(res.status).toBe(401);
  });

  it('GET /api/me/matches responde 401 sin sesión', async () => {
    const res = await fetch(`${base}/api/me/matches`);
    expect(res.status).toBe(401);
  });

  it('rechaza JSON inválido con 400', async () => {
    const res = await fetch(`${base}/api/me`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{no es json',
    });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'INVALID_JSON', message: 'El cuerpo JSON no es válido.' });
  });

  it('devuelve 404 para rutas de API desconocidas', async () => {
    const res = await fetch(`${base}/api/no-existe`);
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: 'NOT_FOUND' });
  });

  it('CORS permite el origen configurado y no el no autorizado', async () => {
    const allowed = await fetch(`${base}/api/health`, {
      headers: { origin: 'http://localhost:4200' },
    });
    expect(allowed.headers.get('access-control-allow-origin')).toBe('http://localhost:4200');

    const denied = await fetch(`${base}/api/health`, {
      headers: { origin: 'http://malicioso.example' },
    });
    expect(denied.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('rechaza peticiones que cambian estado desde un origen no permitido', async () => {
    const res = await fetch(`${base}/api/auth/logout`, {
      method: 'POST',
      headers: { origin: 'http://malicioso.example' },
    });
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: 'ORIGIN_NOT_ALLOWED' });
  });

  it('POST /api/auth/logout sin sesión responde 401 UNAUTHENTICATED', async () => {
    const res = await fetch(`${base}/api/auth/logout`, {
      method: 'POST',
      headers: { origin: 'http://localhost:4200' },
    });
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ error: 'UNAUTHENTICATED' });
  });
});
