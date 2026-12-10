import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createServer, type Server } from 'node:http';
import { createHash } from 'node:crypto';
import jwt from 'jsonwebtoken';

/*
 * Flujo HTTP de OAuth con DOBLES: el intercambio con Google y la persistencia se
 * sustituyen. No hay red ni credenciales reales. Las credenciales son ficticias.
 */
const doubles = vi.hoisted(() => {
  process.env['GOOGLE_CLIENT_ID'] = 'test-client-id.apps.googleusercontent.com';
  process.env['GOOGLE_CLIENT_SECRET'] = 'test-client-secret-ficticio';
  return {
    exchange: vi.fn(),
    upsertGoogleUser: vi.fn(),
    seedCharacterCatalog: vi.fn(),
    findMe: vi.fn(),
  };
});

vi.mock('./google.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./google.js')>()),
  exchangeGoogleCode: doubles.exchange,
}));

vi.mock('../persistence/users.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../persistence/users.js')>()),
  upsertGoogleUser: doubles.upsertGoogleUser,
  findMe: doubles.findMe,
}));

vi.mock('../persistence/progression.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../persistence/progression.js')>()),
  seedCharacterCatalog: doubles.seedCharacterCatalog,
}));

import { createApp } from '../app.js';
import { signSessionToken, verifySessionToken, verifyOAuthCookie } from './session.js';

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
  doubles.exchange.mockReset();
  doubles.upsertGoogleUser.mockReset();
  doubles.seedCharacterCatalog.mockReset();
  doubles.seedCharacterCatalog.mockResolvedValue(12);
  doubles.findMe.mockReset();
});

/** Devuelve el valor de una cookie emitida por Set-Cookie, o null. */
function setCookieValue(res: Response, name: string): string | null {
  for (const header of res.headers.getSetCookie()) {
    if (header.startsWith(`${name}=`)) {
      return header.slice(name.length + 1).split(';')[0] ?? '';
    }
  }
  return null;
}

function setCookieHeader(res: Response, name: string): string | undefined {
  return res.headers.getSetCookie().find((header) => header.startsWith(`${name}=`));
}

async function startLogin(): Promise<{ oauthCookie: string; authUrl: URL }> {
  const res = await fetch(`${base}/api/auth/google/login`, { redirect: 'manual' });
  expect(res.status).toBe(302);
  const oauthCookie = setCookieValue(res, 'obp_oauth');
  if (!oauthCookie) {
    throw new Error('El login no emitió la cookie temporal de OAuth.');
  }
  const location = res.headers.get('location');
  if (!location) {
    throw new Error('El login no redirigió.');
  }
  return { oauthCookie, authUrl: new URL(location) };
}

function callback(query: Record<string, string>, cookie?: string): Promise<Response> {
  const url = new URL(`${base}/api/auth/google/callback`);
  for (const [key, value] of Object.entries(query)) {
    url.searchParams.set(key, value);
  }
  return fetch(url, {
    redirect: 'manual',
    headers: cookie ? { cookie: `obp_oauth=${cookie}` } : {},
  });
}

const IDENTITY = {
  sub: 'google-sub-ficticio',
  email: 'luffy@example.test',
  displayName: 'Luffy',
  avatarUrl: null,
};

describe('inicio de sesión: cookie temporal y parámetros de Google', () => {
  it('la cookie temporal es httpOnly, SameSite=Lax, de vida corta y solo llega al callback', async () => {
    const res = await fetch(`${base}/api/auth/google/login`, { redirect: 'manual' });
    const header = setCookieHeader(res, 'obp_oauth') ?? '';
    expect(header).toMatch(/HttpOnly/i);
    expect(header).toMatch(/SameSite=Lax/i);
    expect(header).toMatch(/Path=\/api\/auth/);
    expect(header).toMatch(/Max-Age=600/);
  });

  it('la redirección usa S256 y el state, nonce y challenge coinciden con la cookie firmada', async () => {
    const { oauthCookie, authUrl } = await startLogin();
    const pending = verifyOAuthCookie(oauthCookie);
    expect(pending).not.toBeNull();
    expect(authUrl.searchParams.get('state')).toBe(pending?.state);
    expect(authUrl.searchParams.get('nonce')).toBe(pending?.nonce);
    expect(authUrl.searchParams.get('code_challenge_method')).toBe('S256');
    const expectedChallenge = createHash('sha256').update(pending?.codeVerifier ?? '').digest('base64url');
    expect(authUrl.searchParams.get('code_challenge')).toBe(expectedChallenge);
  });

  it('cada inicio de sesión genera un state y un nonce distintos', async () => {
    const first = await startLogin();
    const second = await startLogin();
    expect(first.authUrl.searchParams.get('state')).not.toBe(second.authUrl.searchParams.get('state'));
    expect(first.authUrl.searchParams.get('nonce')).not.toBe(second.authUrl.searchParams.get('nonce'));
  });
});

describe('callback: validación de state, cookie y código', () => {
  it('rechaza un state que no coincide con el de la cookie y no intercambia el código', async () => {
    const { oauthCookie } = await startLogin();
    const res = await callback({ code: 'codigo-ficticio', state: 'state-falsificado' }, oauthCookie);
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toContain('/login?error=auth_failed');
    expect(setCookieValue(res, 'obp_session')).toBeNull();
    expect(doubles.exchange).not.toHaveBeenCalled();
  });

  it('rechaza el callback sin cookie temporal', async () => {
    const { authUrl } = await startLogin();
    const res = await callback({ code: 'codigo-ficticio', state: authUrl.searchParams.get('state') ?? '' });
    expect(res.headers.get('location')).toContain('error=auth_failed');
    expect(doubles.exchange).not.toHaveBeenCalled();
  });

  it('rechaza una cookie temporal firmada con otro secreto', async () => {
    const forged = jwt.sign(
      { state: 'st', nonce: 'no', codeVerifier: 'cv' },
      'secreto-ajeno-de-prueba-de-treinta-y-dos',
      { algorithm: 'HS256', issuer: 'one-piece-battle-arena', audience: 'obp-oauth', expiresIn: 600 },
    );
    const res = await callback({ code: 'codigo-ficticio', state: 'st' }, forged);
    expect(res.headers.get('location')).toContain('error=auth_failed');
    expect(doubles.exchange).not.toHaveBeenCalled();
  });

  it('rechaza un token de sesión usado como cookie temporal', async () => {
    const sessionAsOauth = signSessionToken('user-1');
    const res = await callback({ code: 'codigo-ficticio', state: 'cualquiera' }, sessionAsOauth);
    expect(res.headers.get('location')).toContain('error=auth_failed');
    expect(doubles.exchange).not.toHaveBeenCalled();
  });

  it('rechaza el callback si Google devuelve error (acceso denegado)', async () => {
    const { oauthCookie, authUrl } = await startLogin();
    const res = await callback({ error: 'access_denied', state: authUrl.searchParams.get('state') ?? '' }, oauthCookie);
    expect(res.headers.get('location')).toContain('error=auth_failed');
    expect(setCookieHeader(res, 'obp_oauth')).toMatch(/Max-Age=0|Expires=/);
    expect(doubles.exchange).not.toHaveBeenCalled();
  });

  it('rechaza el callback sin código', async () => {
    const { oauthCookie, authUrl } = await startLogin();
    const res = await callback({ state: authUrl.searchParams.get('state') ?? '' }, oauthCookie);
    expect(res.headers.get('location')).toContain('error=auth_failed');
    expect(doubles.exchange).not.toHaveBeenCalled();
  });

  it('acepta parámetros repetidos (code como array) sin lanzar excepción', async () => {
    const { oauthCookie, authUrl } = await startLogin();
    const url = new URL(`${base}/api/auth/google/callback`);
    url.searchParams.append('code', 'a');
    url.searchParams.append('code', 'b');
    url.searchParams.set('state', authUrl.searchParams.get('state') ?? '');
    const res = await fetch(url, { redirect: 'manual', headers: { cookie: `obp_oauth=${oauthCookie}` } });
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toContain('error=auth_failed');
    expect(doubles.exchange).not.toHaveBeenCalled();
  });

  it('si el intercambio falla, no emite sesión y no revela el motivo al navegador', async () => {
    const { oauthCookie, authUrl } = await startLogin();
    doubles.exchange.mockRejectedValue(new Error('invalid_grant: detalle interno de Google'));
    const res = await callback({ code: 'codigo-ficticio', state: authUrl.searchParams.get('state') ?? '' }, oauthCookie);
    expect(res.headers.get('location')).toBe('http://localhost:4200/login?error=auth_failed');
    expect(setCookieValue(res, 'obp_session')).toBeNull();
    const body = await res.text();
    expect(body).not.toContain('invalid_grant');
  });
});

describe('callback correcto (con dobles de Google y de base de datos)', () => {
  it('emite la cookie de sesión httpOnly, pasa nonce y verificador, y redirige al menú', async () => {
    const { oauthCookie, authUrl } = await startLogin();
    const pending = verifyOAuthCookie(oauthCookie);
    doubles.exchange.mockResolvedValue(IDENTITY);
    doubles.upsertGoogleUser.mockResolvedValue('user-uuid-ficticio');

    const res = await callback({ code: 'codigo-ficticio', state: authUrl.searchParams.get('state') ?? '' }, oauthCookie);

    expect(doubles.exchange).toHaveBeenCalledWith({
      code: 'codigo-ficticio',
      codeVerifier: pending?.codeVerifier,
      expectedNonce: pending?.nonce,
    });
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe('http://localhost:4200/menu');

    const sessionHeader = setCookieHeader(res, 'obp_session') ?? '';
    expect(sessionHeader).toMatch(/HttpOnly/i);
    expect(sessionHeader).toMatch(/SameSite=Lax/i);
    expect(sessionHeader).toMatch(/Path=\//);
    expect(sessionHeader).toMatch(/Max-Age=86400/);
    expect(sessionHeader).not.toMatch(/Secure/i);

    const token = setCookieValue(res, 'obp_session');
    expect(verifySessionToken(token ?? '')).toBe('user-uuid-ficticio');
  });

  it('borra la cookie temporal al completar el login', async () => {
    const { oauthCookie, authUrl } = await startLogin();
    doubles.exchange.mockResolvedValue(IDENTITY);
    doubles.upsertGoogleUser.mockResolvedValue('user-uuid-ficticio');
    const res = await callback({ code: 'codigo-ficticio', state: authUrl.searchParams.get('state') ?? '' }, oauthCookie);
    expect(setCookieHeader(res, 'obp_oauth')).toMatch(/Max-Age=0|Expires=/);
  });

  it('la cookie de sesión concedida permite acceder a /api/me y el logout la borra', async () => {
    const { oauthCookie, authUrl } = await startLogin();
    doubles.exchange.mockResolvedValue(IDENTITY);
    doubles.upsertGoogleUser.mockResolvedValue('user-uuid-ficticio');
    doubles.findMe.mockResolvedValue({
      user: { id: 'user-uuid-ficticio', email: IDENTITY.email, displayName: 'Luffy', avatarUrl: null },
      stats: { wins: 0, losses: 0, draws: 0, matchesPlayed: 0 },
      unlockedCharacterIds: ['monkey-d-luffy'],
    });
    const loginRes = await callback({ code: 'codigo-ficticio', state: authUrl.searchParams.get('state') ?? '' }, oauthCookie);
    const session = setCookieValue(loginRes, 'obp_session');
    expect(session).not.toBeNull();

    const me = await fetch(`${base}/api/me`, { headers: { cookie: `obp_session=${session}` } });
    expect(me.status).toBe(200);
    expect(doubles.findMe).toHaveBeenCalledWith('user-uuid-ficticio');

    const logout = await fetch(`${base}/api/auth/logout`, {
      method: 'POST',
      headers: { cookie: `obp_session=${session}` },
    });
    expect(logout.status).toBe(204);
    const cleared = logout.headers.getSetCookie().find((header) => header.startsWith('obp_session=')) ?? '';
    expect(cleared).toMatch(/HttpOnly/i);
    expect(cleared).toMatch(/Path=\//);
    expect(cleared).toMatch(/Max-Age=0|Expires=Thu, 01 Jan 1970/);
  });

  // El logout revoca el jti de la sesión: el mismo JWT deja de aceptarse aunque se reenvíe la cookie.
  it('un JWT deja de aceptarse tras cerrar sesión (revocación en servidor)', async () => {
    const { oauthCookie, authUrl } = await startLogin();
    doubles.exchange.mockResolvedValue(IDENTITY);
    doubles.upsertGoogleUser.mockResolvedValue('user-uuid-ficticio');
    doubles.findMe.mockResolvedValue({
      user: { id: 'user-uuid-ficticio', email: IDENTITY.email, displayName: 'Luffy', avatarUrl: null },
      stats: { wins: 0, losses: 0, draws: 0, matchesPlayed: 0 },
      unlockedCharacterIds: [],
    });
    const loginRes = await callback({ code: 'codigo-ficticio', state: authUrl.searchParams.get('state') ?? '' }, oauthCookie);
    const session = setCookieValue(loginRes, 'obp_session');

    const logout = await fetch(`${base}/api/auth/logout`, {
      method: 'POST',
      headers: { cookie: `obp_session=${session}` },
    });
    expect(logout.status).toBe(204);
    const replay = await fetch(`${base}/api/me`, { headers: { cookie: `obp_session=${session}` } });
    expect(replay.status).toBe(401);
    // Un segundo logout con el mismo token ya no tiene sesión que cerrar.
    const again = await fetch(`${base}/api/auth/logout`, {
      method: 'POST',
      headers: { cookie: `obp_session=${session}` },
    });
    expect(again.status).toBe(401);
  });
});
