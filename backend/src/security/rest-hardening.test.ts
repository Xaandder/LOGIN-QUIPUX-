import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createServer, type Server } from 'node:http';
import jwt from 'jsonwebtoken';
import { createApp } from '../app.js';
import { signSessionToken } from '../auth/session.js';

/*
 * Endurecimiento de la API REST sin base de datos ni red externa.
 * La app se monta con createApp() sobre un servidor de prueba en un puerto libre.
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

const ALLOWED = 'http://localhost:4200';
const EVIL = 'http://malicioso.example';

describe('protección de endpoints sin sesión', () => {
  it('GET /api/me responde 401 sin cookie', async () => {
    const res = await fetch(`${base}/api/me`);
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'UNAUTHENTICATED', message: 'Necesitas iniciar sesión.' });
  });

  it('GET /api/me/matches responde 401 sin cookie', async () => {
    const res = await fetch(`${base}/api/me/matches`);
    expect(res.status).toBe(401);
  });

  it('GET /api/me responde 401 con un JWT firmado por otro secreto', async () => {
    const foreign = jwt.sign({}, 'secreto-ajeno-de-prueba-de-treinta-y-dos', {
      algorithm: 'HS256',
      subject: 'admin',
      issuer: 'one-piece-battle-arena',
      audience: 'obp-web',
      expiresIn: 300,
    });
    const res = await fetch(`${base}/api/me`, { headers: { cookie: `obp_session=${foreign}` } });
    expect(res.status).toBe(401);
  });

  it('GET /api/me responde 401 con un JWT caducado', async () => {
    const expired = jwt.sign({}, process.env['JWT_SECRET'] as string, {
      algorithm: 'HS256',
      subject: 'user-1',
      issuer: 'one-piece-battle-arena',
      audience: 'obp-web',
      expiresIn: -60,
    });
    const res = await fetch(`${base}/api/me`, { headers: { cookie: `obp_session=${expired}` } });
    expect(res.status).toBe(401);
  });

  it('GET /api/me ignora un userId en la query o en cabeceras personalizadas', async () => {
    const res = await fetch(`${base}/api/me?userId=admin`, { headers: { 'x-user-id': 'admin' } });
    expect(res.status).toBe(401);
  });

  // Logout sin sesión válida: 401 UNAUTHENTICATED (especificación del orquestador).
  it('POST /api/auth/logout sin sesión se rechaza con 401 (especificación del orquestador)', async () => {
    const res = await fetch(`${base}/api/auth/logout`, { method: 'POST', headers: { origin: ALLOWED } });
    expect(res.status).toBe(401);
  });
});

describe('límite del cuerpo JSON (32 kb)', () => {
  it('acepta cuerpos pequeños y los pasa a la ruta (404 por no existir, no 413)', async () => {
    const res = await fetch(`${base}/api/no-existe`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ relleno: 'x'.repeat(8 * 1024) }),
    });
    expect(res.status).toBe(404);
  });

  // El manejador de errores de app.ts reconoce el rechazo por tamaño de body-parser y responde 413.
  it('rechaza un cuerpo mayor de 32 kb con 413 (no con 500)', async () => {
    const res = await fetch(`${base}/api/no-existe`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ relleno: 'x'.repeat(40 * 1024) }),
    });
    expect(res.status).toBe(413);
  });

  it('rechaza un cuerpo mayor de 32 kb sin devolver detalles internos (estado real: 4xx o 5xx sin pila)', async () => {
    const res = await fetch(`${base}/api/no-existe`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ relleno: 'x'.repeat(40 * 1024) }),
    });
    expect(res.status).toBeGreaterThanOrEqual(400);
    const text = await res.text();
    expect(text).not.toMatch(/at .*\(.*:\d+:\d+\)/);
    expect(text).not.toContain('node_modules');
  });

  it('JSON mal formado responde 400 INVALID_JSON con cuerpo genérico', async () => {
    const res = await fetch(`${base}/api/me`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: ALLOWED },
      body: '{"no": cerrado',
    });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'INVALID_JSON', message: 'El cuerpo JSON no es válido.' });
  });
});

describe('los errores no filtran información interna', () => {
  it('un fallo de base de datos con sesión válida responde 500 con mensaje genérico', async () => {
    // Sin DATABASE_URL (vitest.setup), findMe lanza PersistenceUnavailableError.
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      const token = signSessionToken('user-sin-bd');
      const res = await fetch(`${base}/api/me`, { headers: { cookie: `obp_session=${token}` } });
      expect(res.status).toBe(500);
      const body = (await res.json()) as Record<string, unknown>;
      expect(Object.keys(body).sort()).toEqual(['error', 'message']);
      expect(body['error']).toBe('INTERNAL_ERROR');
      const serialized = JSON.stringify(body);
      expect(serialized).not.toContain('stack');
      expect(serialized).not.toContain('DATABASE');
      expect(serialized).not.toContain('PersistenceUnavailable');
      expect(serialized).not.toMatch(/\.ts|\.js:\d+/);
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('una ruta inexistente devuelve un cuerpo fijo sin eco de la ruta', async () => {
    const res = await fetch(`${base}/api/<script>alert(1)</script>`);
    expect(res.status).toBe(404);
    const body = await res.text();
    expect(body).not.toContain('<script>');
    expect(JSON.parse(body)).toEqual({ error: 'NOT_FOUND', message: 'Ruta no encontrada.' });
  });

  it('no expone la cabecera X-Powered-By', async () => {
    const res = await fetch(`${base}/api/health`);
    expect(res.headers.get('x-powered-by')).toBeNull();
  });

  it('incluye cabeceras de seguridad en las respuestas', async () => {
    const res = await fetch(`${base}/api/health`);
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('x-frame-options')).toBe('DENY');
    expect(res.headers.get('referrer-policy')).toBe('no-referrer');
  });
});

describe('CORS y origen de confianza', () => {
  it('nunca responde Access-Control-Allow-Origin con comodín', async () => {
    const res = await fetch(`${base}/api/health`, { headers: { origin: EVIL } });
    expect(res.headers.get('access-control-allow-origin')).not.toBe('*');
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('para el origen permitido activa credenciales sin comodín', async () => {
    const res = await fetch(`${base}/api/health`, { headers: { origin: ALLOWED } });
    expect(res.headers.get('access-control-allow-origin')).toBe(ALLOWED);
    expect(res.headers.get('access-control-allow-credentials')).toBe('true');
  });

  it('la preflight de un origen ajeno no recibe permiso', async () => {
    const res = await fetch(`${base}/api/auth/logout`, {
      method: 'OPTIONS',
      headers: {
        origin: EVIL,
        'access-control-request-method': 'POST',
      },
    });
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('bloquea POST desde un origen ajeno antes de enrutar (403, no 404)', async () => {
    const res = await fetch(`${base}/api/me`, { method: 'POST', headers: { origin: EVIL } });
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: 'ORIGIN_NOT_ALLOWED', message: 'Origen no permitido.' });
  });

  it('bloquea logout desde un origen ajeno aunque la cookie esté presente', async () => {
    const res = await fetch(`${base}/api/auth/logout`, {
      method: 'POST',
      headers: { origin: EVIL, cookie: `obp_session=${signSessionToken('user-1')}` },
    });
    expect(res.status).toBe(403);
    expect(res.headers.get('set-cookie')).toBeNull();
  });

  it('las lecturas (GET) no están limitadas por origen', async () => {
    const res = await fetch(`${base}/api/characters`, { headers: { origin: EVIL } });
    expect(res.status).toBe(200);
  });
});
