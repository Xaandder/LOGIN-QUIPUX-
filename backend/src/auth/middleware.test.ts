import { afterEach, describe, expect, it, vi } from 'vitest';
import type { NextFunction, Request, Response } from 'express';
import { authUserId, requireAuth, requireTrustedOrigin, securityHeaders } from './middleware.js';
import { readCookie, sessionCookieOptions, oauthCookieOptions, clearCookieOptions } from './cookies.js';
import { signSessionToken } from './session.js';

interface FakeResponse {
  statusCode: number;
  body: unknown;
  headers: Record<string, string>;
  locals: Record<string, unknown>;
  status(code: number): FakeResponse;
  json(body: unknown): FakeResponse;
  setHeader(name: string, value: string): void;
}

function fakeResponse(): FakeResponse {
  const res: FakeResponse = {
    statusCode: 200,
    body: undefined,
    headers: {},
    locals: {},
    status(code) {
      res.statusCode = code;
      return res;
    },
    json(body) {
      res.body = body;
      return res;
    },
    setHeader(name, value) {
      res.headers[name] = value;
    },
  };
  return res;
}

function fakeRequest(overrides: Partial<{ method: string; origin: string; cookie: string; query: unknown; body: unknown; headers: Record<string, string> }> = {}) {
  const headers: Record<string, string> = { ...(overrides.headers ?? {}) };
  if (overrides.origin !== undefined) {
    headers['origin'] = overrides.origin;
  }
  if (overrides.cookie !== undefined) {
    headers['cookie'] = overrides.cookie;
  }
  return {
    method: overrides.method ?? 'GET',
    headers,
    query: overrides.query ?? {},
    body: overrides.body ?? {},
  };
}

function asExpress(req: unknown, res: FakeResponse): { req: Request; res: Response } {
  return { req: req as Request, res: res as unknown as Response };
}

describe('requireAuth', () => {
  it('responde 401 sin cookie y no llama al siguiente middleware', async () => {
    const next = vi.fn<NextFunction>();
    const res = fakeResponse();
    const { req } = asExpress(fakeRequest(), res);
    await requireAuth(req, res as unknown as Response, next);
    expect(res.statusCode).toBe(401);
    expect(res.body).toEqual({ error: 'UNAUTHENTICATED', message: 'Necesitas iniciar sesión.' });
    expect(next).not.toHaveBeenCalled();
  });

  it('responde 401 con una cookie de sesión alterada', async () => {
    const next = vi.fn<NextFunction>();
    const res = fakeResponse();
    const token = signSessionToken('user-1');
    const { req } = asExpress(fakeRequest({ cookie: `obp_session=${token}x` }), res);
    await requireAuth(req, res as unknown as Response, next);
    expect(res.statusCode).toBe(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('ignora cualquier identidad enviada en cabeceras, query o cuerpo', async () => {
    const next = vi.fn<NextFunction>();
    const res = fakeResponse();
    const { req } = asExpress(
      fakeRequest({
        headers: { 'x-user-id': 'admin', authorization: 'Bearer admin' },
        query: { userId: 'admin' },
        body: { userId: 'admin', sub: 'admin' },
      }),
      res,
    );
    await requireAuth(req, res as unknown as Response, next);
    expect(res.statusCode).toBe(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('con sesión válida adjunta el userId verificado y continúa', async () => {
    const next = vi.fn<NextFunction>();
    const res = fakeResponse();
    const { req } = asExpress(fakeRequest({ cookie: `obp_session=${signSessionToken('user-42')}` }), res);
    await requireAuth(req, res as unknown as Response, next);
    expect(next).toHaveBeenCalledOnce();
    expect(authUserId(res as unknown as Response)).toBe('user-42');
  });

  it('authUserId lanza error si requireAuth no se ejecutó antes', () => {
    const res = fakeResponse();
    expect(() => authUserId(res as unknown as Response)).toThrow('requireAuth no se ejecutó');
  });
});

describe('requireTrustedOrigin (defensa CSRF complementaria)', () => {
  const allowed = 'http://localhost:4200';

  it('deja pasar lecturas (GET) incluso desde un origen ajeno', () => {
    const next = vi.fn<NextFunction>();
    const res = fakeResponse();
    const { req } = asExpress(fakeRequest({ method: 'GET', origin: 'http://malicioso.example' }), res);
    requireTrustedOrigin(req, res as unknown as Response, next);
    expect(next).toHaveBeenCalledOnce();
  });

  it('bloquea POST, PUT y DELETE desde un origen no permitido con 403', () => {
    for (const method of ['POST', 'PUT', 'DELETE']) {
      const next = vi.fn<NextFunction>();
      const res = fakeResponse();
      const { req } = asExpress(fakeRequest({ method, origin: 'http://malicioso.example' }), res);
      requireTrustedOrigin(req, res as unknown as Response, next);
      expect(res.statusCode).toBe(403);
      expect(res.body).toEqual({ error: 'ORIGIN_NOT_ALLOWED', message: 'Origen no permitido.' });
      expect(next).not.toHaveBeenCalled();
    }
  });

  it('bloquea el origen "null" (página sandbox o redirección opaca)', () => {
    const next = vi.fn<NextFunction>();
    const res = fakeResponse();
    const { req } = asExpress(fakeRequest({ method: 'POST', origin: 'null' }), res);
    requireTrustedOrigin(req, res as unknown as Response, next);
    expect(res.statusCode).toBe(403);
    expect(next).not.toHaveBeenCalled();
  });

  it('compara el origen exactamente: barra final o mayúsculas no equivalen al permitido', () => {
    for (const origin of ['http://localhost:4200/', 'HTTP://LOCALHOST:4200', 'http://localhost:42000']) {
      const next = vi.fn<NextFunction>();
      const res = fakeResponse();
      const { req } = asExpress(fakeRequest({ method: 'POST', origin }), res);
      requireTrustedOrigin(req, res as unknown as Response, next);
      expect(res.statusCode, origin).toBe(403);
      expect(next, origin).not.toHaveBeenCalled();
    }
  });

  it('permite POST desde el origen configurado', () => {
    const next = vi.fn<NextFunction>();
    const res = fakeResponse();
    const { req } = asExpress(fakeRequest({ method: 'POST', origin: allowed }), res);
    requireTrustedOrigin(req, res as unknown as Response, next);
    expect(next).toHaveBeenCalledOnce();
  });

  it('permite peticiones sin cabecera Origin (clientes no navegador; sin cookies de navegador)', () => {
    const next = vi.fn<NextFunction>();
    const res = fakeResponse();
    const { req } = asExpress(fakeRequest({ method: 'POST' }), res);
    requireTrustedOrigin(req, res as unknown as Response, next);
    expect(next).toHaveBeenCalledOnce();
  });
});

describe('cabeceras de seguridad', () => {
  it('añade cabeceras restrictivas a cualquier respuesta', () => {
    const next = vi.fn<NextFunction>();
    const res = fakeResponse();
    securityHeaders(fakeRequest() as unknown as Request, res as unknown as Response, next);
    expect(res.headers['X-Content-Type-Options']).toBe('nosniff');
    expect(res.headers['X-Frame-Options']).toBe('DENY');
    expect(res.headers['Referrer-Policy']).toBe('no-referrer');
    expect(next).toHaveBeenCalledOnce();
  });
});

describe('lectura de cookies', () => {
  it('no confunde una cookie cuyo nombre contiene el buscado', () => {
    expect(readCookie('xobp_session=abc; obp_session_old=def', 'obp_session')).toBeNull();
  });

  it('devuelve null sin cabecera o sin la cookie buscada', () => {
    expect(readCookie(undefined, 'obp_session')).toBeNull();
    expect(readCookie('otra=1', 'obp_session')).toBeNull();
  });

  it('no lanza excepción con codificación de porcentaje inválida', () => {
    expect(readCookie('obp_session=%E0%A4%A', 'obp_session')).toBe('%E0%A4%A');
  });

  // Con cookies duplicadas del mismo nombre no se usa ninguna (un subdominio podría "tapar" la legítima).
  it('con cookies duplicadas del mismo nombre no usa ninguna de ellas', () => {
    expect(readCookie('obp_session=atacante; obp_session=legitima', 'obp_session')).toBeNull();
  });
});

describe('opciones de cookie', () => {
  it('la cookie de sesión es httpOnly, SameSite=Lax y de ruta raíz (entorno de prueba: sin Secure)', async () => {
    const options = (await import('./cookies.js')).sessionCookieOptions();
    expect(options).toMatchObject({ httpOnly: true, sameSite: 'lax', path: '/', secure: false });
    expect(options.maxAge).toBe(24 * 60 * 60 * 1000);
  });

  it('la cookie temporal de OAuth solo viaja a /api/auth', () => {
    expect(oauthCookieOptions()).toMatchObject({ httpOnly: true, sameSite: 'lax', path: '/api/auth' });
  });

  it('el borrado conserva httpOnly y la ruta de la cookie original', () => {
    expect(clearCookieOptions('/')).toMatchObject({ httpOnly: true, path: '/' });
  });

  describe('en producción', () => {
    afterEach(() => {
      delete process.env['NODE_ENV'];
      process.env['NODE_ENV'] = 'test';
      vi.resetModules();
    });

    it('marca Secure en producción', async () => {
      process.env['NODE_ENV'] = 'production';
      vi.resetModules();
      const cookies = await import('./cookies.js');
      expect(cookies.sessionCookieOptions()).toMatchObject({ httpOnly: true, secure: true, sameSite: 'lax' });
      expect(cookies.oauthCookieOptions()).toMatchObject({ secure: true });
      expect(cookies.clearCookieOptions('/')).toMatchObject({ secure: true });
    });
  });
});
