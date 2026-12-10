import { config } from '../config.js';

/**
 * Lee una cookie sin dependencias externas. Devuelve null si no existe, si está mal formada
 * o si el nombre aparece más de una vez: con duplicados no se sabe cuál es legítima
 * (un subdominio puede fijar otra con el mismo nombre), así que se rechaza la lectura.
 */
export function readCookie(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) {
    return null;
  }
  const values: string[] = [];
  for (const part of cookieHeader.split(';')) {
    const index = part.indexOf('=');
    if (index < 0) {
      continue;
    }
    const key = part.slice(0, index).trim();
    if (key !== name) {
      continue;
    }
    values.push(part.slice(index + 1).trim());
  }
  if (values.length !== 1) {
    return null;
  }
  const raw = values[0] ?? '';
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export interface CookieOptions {
  httpOnly: boolean;
  secure: boolean;
  sameSite: 'lax' | 'strict';
  maxAge?: number;
  path: string;
}

export function sessionCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: 'lax',
    maxAge: config.sessionMaxAgeSeconds * 1000,
    path: '/',
  };
}

export function oauthCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: 'lax',
    maxAge: config.oauthMaxAgeSeconds * 1000,
    path: '/api/auth',
  };
}

export function clearCookieOptions(path: string): CookieOptions {
  return {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: 'lax',
    path,
  };
}
