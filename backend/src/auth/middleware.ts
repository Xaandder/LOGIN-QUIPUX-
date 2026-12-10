import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { ApiError } from '@obp/shared';
import { config, isPersistenceConfigured, isTrustedOrigin } from '../config.js';
import { upsertSupabaseUser } from '../persistence/users.js';
import { getSessionUserId } from './session.js';
import { readBearerToken, verifySupabaseAccessToken } from './supabase.js';

function unauthenticated(res: Response): void {
  const body: ApiError = { error: 'UNAUTHENTICATED', message: 'Necesitas iniciar sesión.' };
  res.status(401).json(body);
}

/**
 * Autentica la petición y adjunta el userId verificado a res.locals.
 *
 * - Con `Authorization: Bearer <access_token>` valida el token contra Supabase y
 *   crea/recupera el usuario en Prisma (el token nunca se usa como identidad directa).
 * - Sin bearer, usa la cookie de sesión propia `obp_session`.
 *
 * Nunca lee identidad del cuerpo ni de la query.
 */
export const requireAuth: RequestHandler = async (req, res, next) => {
  const bearer = readBearerToken(req.headers.authorization);
  if (bearer) {
    const identity = await verifySupabaseAccessToken(bearer);
    if (!identity) {
      unauthenticated(res);
      return;
    }
    if (!isPersistenceConfigured()) {
      const body: ApiError = {
        error: 'PERSISTENCE_NOT_CONFIGURED',
        message: 'La persistencia no está configurada en el servidor.',
      };
      res.status(503).json(body);
      return;
    }
    try {
      const userId = await upsertSupabaseUser({ ...identity });
      res.locals['userId'] = userId;
      next();
    } catch (error) {
      console.error(
        '[auth] no se pudo vincular el usuario de Supabase:',
        error instanceof Error ? error.message : 'error',
      );
      const body: ApiError = { error: 'INTERNAL_ERROR', message: 'No se pudo completar la operación.' };
      res.status(500).json(body);
    }
    return;
  }

  const userId = getSessionUserId(req.headers.cookie);
  if (!userId) {
    unauthenticated(res);
    return;
  }
  res.locals['userId'] = userId;
  next();
};

export function authUserId(res: Response): string {
  const userId = res.locals['userId'];
  if (typeof userId !== 'string') {
    throw new Error('requireAuth no se ejecutó antes de leer el usuario.');
  }
  return userId;
}

const hits = new Map<string, number[]>();
/** Tope de IPs en memoria: evita que el mapa crezca sin límite con direcciones de origen distintas. */
const MAX_RATE_LIMIT_KEYS = 10_000;
let lastRateLimitSweep = 0;

/** Elimina las IPs cuyos intentos han salido de la ventana. */
function sweepRateLimitHits(now: number): void {
  for (const [key, times] of hits) {
    const recent = times.filter((time) => now - time < config.rateLimit.windowMs);
    if (recent.length === 0) {
      hits.delete(key);
    } else {
      hits.set(key, recent);
    }
  }
}

/** Límite básico por IP en memoria, suficiente para una instancia única. */
export const rateLimit: RequestHandler = (req, res, next) => {
  const now = Date.now();
  const key = req.socket.remoteAddress ?? 'unknown';
  if (now - lastRateLimitSweep >= config.rateLimit.windowMs) {
    sweepRateLimitHits(now);
    lastRateLimitSweep = now;
  }
  if (!hits.has(key) && hits.size >= MAX_RATE_LIMIT_KEYS) {
    sweepRateLimitHits(now);
    // Si sigue lleno, se descarta la IP más antigua (orden de inserción) para acotar la memoria.
    const oldest = hits.keys().next();
    if (!oldest.done) {
      hits.delete(oldest.value);
    }
  }
  const recent = (hits.get(key) ?? []).filter((time) => now - time < config.rateLimit.windowMs);
  if (recent.length >= config.rateLimit.max) {
    hits.set(key, recent);
    const body: ApiError = {
      error: 'RATE_LIMITED',
      message: 'Demasiadas solicitudes. Inténtalo de nuevo en unos segundos.',
    };
    res.status(429).json(body);
    return;
  }
  recent.push(now);
  hits.set(key, recent);
  next();
};

export function securityHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
}

/**
 * Defensa CSRF complementaria a SameSite: si el navegador envía Origin en una
 * petición que cambia estado, debe estar en la lista blanca. Los clientes sin
 * Origin (curl, pruebas) pasan; no llevan cookies de navegador.
 */
export const requireTrustedOrigin: RequestHandler = (req, res, next) => {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next();
    return;
  }
  const origin = req.headers.origin;
  if (origin && !isTrustedOrigin(origin, req.headers.host)) {
    const body: ApiError = { error: 'ORIGIN_NOT_ALLOWED', message: 'Origen no permitido.' };
    res.status(403).json(body);
    return;
  }
  next();
};
