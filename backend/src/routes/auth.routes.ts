import { Router, type Response } from 'express';
import type { ApiError, MeResponse } from '@obp/shared';
import { config, isAuthConfigured, isPersistenceConfigured, isSupabaseConfigured } from '../config.js';
import {
  buildGoogleAuthorizationUrl,
  createOAuthPkce,
  exchangeGoogleCode,
  isGoogleOAuthConfigured,
} from '../auth/google.js';
import {
  revokeSessionFromCookie,
  signOAuthCookie,
  signSessionToken,
  verifyOAuthCookie,
  getSessionUserId,
} from '../auth/session.js';
import { readBearerToken, verifySupabaseAccessToken } from '../auth/supabase.js';
import {
  clearCookieOptions,
  oauthCookieOptions,
  readCookie,
  sessionCookieOptions,
} from '../auth/cookies.js';
import { seedCharacterCatalog } from '../persistence/progression.js';
import { findMe, upsertGoogleUser, upsertSupabaseUser } from '../persistence/users.js';

export const authRouter = Router();

function fail(res: Response, status: number, error: string, message: string): void {
  const body: ApiError = { error, message };
  res.status(status).json(body);
}

function frontendPath(path: string): string {
  const base = config.frontendUrl.replace(/\/+$/, '');
  return `${base}${path}`;
}

authRouter.get('/status', (req, res) => {
  res.json({
    googleConfigured: isGoogleOAuthConfigured(),
    supabaseConfigured: isSupabaseConfigured(),
    authenticated: getSessionUserId(req.headers.cookie) !== null,
  });
});

authRouter.get('/google/login', (_req, res) => {
  // Con Supabase configurado, Google OAuth propio queda deprecado y no se usa.
  if (isSupabaseConfigured()) {
    fail(
      res,
      503,
      'SUPABASE_AUTH_ENABLED',
      'El inicio de sesión se gestiona con Supabase Auth.',
    );
    return;
  }
  if (!isGoogleOAuthConfigured()) {
    fail(
      res,
      503,
      'GOOGLE_NOT_CONFIGURED',
      'El inicio de sesión con Google aún no está configurado en el servidor.',
    );
    return;
  }
  const pkce = createOAuthPkce();
  res.cookie(
    config.oauthCookieName,
    signOAuthCookie({ state: pkce.state, nonce: pkce.nonce, codeVerifier: pkce.codeVerifier }),
    oauthCookieOptions(),
  );
  res.redirect(302, buildGoogleAuthorizationUrl(pkce));
});

authRouter.get('/google/callback', async (req, res) => {
  // Con Supabase configurado este callback ya no se usa: se rechaza cualquier enlace antiguo.
  if (isSupabaseConfigured()) {
    res.clearCookie(config.oauthCookieName, clearCookieOptions('/api/auth'));
    fail(
      res,
      503,
      'SUPABASE_AUTH_ENABLED',
      'El inicio de sesión se gestiona con Supabase Auth.',
    );
    return;
  }

  const redirectError = (): void => {
    res.clearCookie(config.oauthCookieName, clearCookieOptions('/api/auth'));
    res.redirect(302, frontendPath('/login?error=auth_failed'));
  };

  if (typeof req.query['error'] === 'string') {
    redirectError();
    return;
  }
  const code = req.query['code'];
  const state = req.query['state'];
  if (typeof code !== 'string' || code.length === 0 || typeof state !== 'string') {
    redirectError();
    return;
  }
  const cookie = readCookie(req.headers.cookie, config.oauthCookieName);
  const pending = cookie ? verifyOAuthCookie(cookie) : null;
  if (!pending || pending.state !== state) {
    redirectError();
    return;
  }

  try {
    const identity = await exchangeGoogleCode({
      code,
      codeVerifier: pending.codeVerifier,
      expectedNonce: pending.nonce,
    });
    await seedCharacterCatalog();
    const userId = await upsertGoogleUser({
      googleSub: identity.sub,
      email: identity.email,
      displayName: identity.displayName,
      avatarUrl: identity.avatarUrl,
    });
    res.cookie(config.sessionCookieName, signSessionToken(userId), sessionCookieOptions());
    res.clearCookie(config.oauthCookieName, clearCookieOptions('/api/auth'));
    res.redirect(302, frontendPath('/menu'));
  } catch (error) {
    console.error(
      '[auth] fallo al completar el login con Google:',
      error instanceof Error ? error.message : 'error desconocido',
    );
    redirectError();
  }
});

/**
 * Bridge con Supabase Auth: el frontend envía el access token de Supabase y el backend
 * lo valida contra Supabase, crea/recupera el usuario de Prisma y emite la sesión
 * propia `obp_session` (la misma que usan REST y Socket.IO).
 */
authRouter.post('/supabase', async (req, res) => {
  if (!isSupabaseConfigured()) {
    fail(
      res,
      503,
      'SUPABASE_NOT_CONFIGURED',
      'El inicio de sesión con Supabase no está configurado en el servidor.',
    );
    return;
  }
  const token = readBearerToken(req.headers.authorization);
  if (!token) {
    fail(res, 401, 'INVALID_SUPABASE_TOKEN', 'El token de Supabase no es válido.');
    return;
  }
  const identity = await verifySupabaseAccessToken(token);
  if (!identity) {
    fail(res, 401, 'INVALID_SUPABASE_TOKEN', 'El token de Supabase no es válido.');
    return;
  }
  if (!isPersistenceConfigured()) {
    fail(
      res,
      503,
      'PERSISTENCE_NOT_CONFIGURED',
      'La persistencia no está configurada en el servidor.',
    );
    return;
  }
  if (!isAuthConfigured()) {
    fail(
      res,
      503,
      'SESSION_NOT_CONFIGURED',
      'La sesión de API no está configurada en el servidor (JWT_SECRET).',
    );
    return;
  }

  try {
    // `upsertSupabaseUser` siembra el catálogo solo si crea un usuario nuevo.
    const userId = await upsertSupabaseUser({ ...identity });
    const me = await findMe(userId);
    if (!me) {
      fail(res, 500, 'INTERNAL_ERROR', 'No se pudo cargar el perfil.');
      return;
    }
    res.cookie(config.sessionCookieName, signSessionToken(userId), sessionCookieOptions());
    res.json(me satisfies MeResponse);
  } catch (error) {
    console.error(
      '[auth] fallo al completar el login con Supabase:',
      error instanceof Error ? error.message : 'error desconocido',
    );
    fail(res, 500, 'INTERNAL_ERROR', 'No se pudo completar la operación.');
  }
});

authRouter.post('/logout', (req, res) => {
  res.clearCookie(config.sessionCookieName, clearCookieOptions('/'));
  if (!revokeSessionFromCookie(req.headers.cookie)) {
    fail(res, 401, 'UNAUTHENTICATED', 'Necesitas iniciar sesión.');
    return;
  }
  res.status(204).end();
});
