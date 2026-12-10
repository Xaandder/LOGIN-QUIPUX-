import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { readCookie } from './cookies.js';

const SESSION_ISSUER = 'one-piece-battle-arena';
const SESSION_AUDIENCE = 'obp-web';

interface SessionClaims {
  sub?: string;
  jti?: string;
  exp?: number;
  iss?: string;
  aud?: string | string[];
}

/*
 * Revocación mínima de sesiones (logout): lista en memoria de jti revocados, cada uno con la
 * caducidad de su token (en ms). Se purga al revocar. AVISO: la lista se pierde al reiniciar el
 * servidor; la solución definitiva es persistirla (tabla jti/exp) o usar refresh tokens revocables.
 */
const revokedSessions = new Map<string, number>();

interface VerifiedSession {
  userId: string;
  jti: string;
  expiresAt: number;
}

/** Firma la sesión propia. Solo incluye el id interno y un jti; nunca email ni datos de juego. */
export function signSessionToken(userId: string): string {
  if (!config.jwtSecret) {
    throw new Error('JWT_SECRET no está configurado.');
  }
  return jwt.sign({}, config.jwtSecret, {
    algorithm: 'HS256',
    subject: userId,
    jwtid: randomUUID(),
    issuer: SESSION_ISSUER,
    audience: SESSION_AUDIENCE,
    expiresIn: config.sessionMaxAgeSeconds,
  });
}

/** Verifica firma, algoritmo, emisor, audiencia, exp, sub y jti. No comprueba revocación. */
function decodeSessionToken(token: string): VerifiedSession | null {
  if (!config.jwtSecret) {
    return null;
  }
  try {
    const decoded = jwt.verify(token, config.jwtSecret, {
      algorithms: ['HS256'],
      issuer: SESSION_ISSUER,
      audience: SESSION_AUDIENCE,
    });
    if (typeof decoded !== 'object' || decoded === null) {
      return null;
    }
    const claims = decoded as SessionClaims;
    // exp y jti son obligatorios: sin exp no hay caducidad y sin jti no se puede revocar.
    if (typeof claims.sub !== 'string' || claims.sub.length === 0) {
      return null;
    }
    if (typeof claims.exp !== 'number' || typeof claims.jti !== 'string' || claims.jti.length === 0) {
      return null;
    }
    return { userId: claims.sub, jti: claims.jti, expiresAt: claims.exp * 1000 };
  } catch {
    return null;
  }
}

/** Verifica firma, algoritmo, emisor, audiencia, expiración y revocación. Devuelve el userId o null. */
export function verifySessionToken(token: string): string | null {
  const session = decodeSessionToken(token);
  if (!session || revokedSessions.has(session.jti)) {
    return null;
  }
  return session.userId;
}

/** Revoca la sesión del token si hoy es válida. Devuelve false si ya estaba revocada, caducada o es inválida. */
export function revokeSessionToken(token: string): boolean {
  const session = decodeSessionToken(token);
  if (!session || revokedSessions.has(session.jti)) {
    return false;
  }
  const now = Date.now();
  for (const [jti, expiresAt] of revokedSessions) {
    if (expiresAt <= now) {
      revokedSessions.delete(jti);
    }
  }
  revokedSessions.set(session.jti, session.expiresAt);
  return true;
}

/** Revoca la sesión de la cookie de la petición (logout). Devuelve false si no hay sesión válida que revocar. */
export function revokeSessionFromCookie(cookieHeader: string | undefined): boolean {
  const token = readCookie(cookieHeader, config.sessionCookieName);
  return token ? revokeSessionToken(token) : false;
}

/** Identidad del usuario a partir de la cabecera Cookie. La usan REST y el handshake de Socket.IO. */
export function getSessionUserId(cookieHeader: string | undefined): string | null {
  const token = readCookie(cookieHeader, config.sessionCookieName);
  return token ? verifySessionToken(token) : null;
}

/** Firma el estado temporal del flujo OAuth (state, nonce y code_verifier). */
export function signOAuthCookie(payload: { state: string; nonce: string; codeVerifier: string }): string {
  if (!config.jwtSecret) {
    throw new Error('JWT_SECRET no está configurado.');
  }
  return jwt.sign(payload, config.jwtSecret, {
    algorithm: 'HS256',
    issuer: SESSION_ISSUER,
    audience: 'obp-oauth',
    expiresIn: config.oauthMaxAgeSeconds,
  });
}

export function verifyOAuthCookie(token: string): {
  state: string;
  nonce: string;
  codeVerifier: string;
} | null {
  if (!config.jwtSecret) {
    return null;
  }
  try {
    const decoded = jwt.verify(token, config.jwtSecret, {
      algorithms: ['HS256'],
      issuer: SESSION_ISSUER,
      audience: 'obp-oauth',
    });
    if (typeof decoded !== 'object' || decoded === null) {
      return null;
    }
    const claims = decoded as Record<string, unknown>;
    if (
      typeof claims['state'] !== 'string' ||
      typeof claims['nonce'] !== 'string' ||
      typeof claims['codeVerifier'] !== 'string'
    ) {
      return null;
    }
    return {
      state: claims['state'],
      nonce: claims['nonce'],
      codeVerifier: claims['codeVerifier'],
    };
  } catch {
    return null;
  }
}
