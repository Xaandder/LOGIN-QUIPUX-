import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { getConnectionString } from '@netlify/database';

// Node 24 permite cargar .env sin dependencias. En pruebas no se lee el .env real:
// cada test declara sus propias variables y así no depende de la configuración local.
const envFile = resolve(process.cwd(), '.env');
if (process.env['NODE_ENV'] !== 'test' && existsSync(envFile)) {
  try {
    process.loadEnvFile(envFile);
  } catch (error) {
    console.error('[config] no se pudo cargar .env:', error instanceof Error ? error.message : 'error');
  }
}

const DEFAULT_CORS_ORIGIN = 'http://localhost:4200';

function list(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

// En pruebas se ignora el entorno de Netlify, igual que el .env local.
const isTest = process.env['NODE_ENV'] === 'test';

/** Cadena de Netlify Database si el proyecto la tiene (Netlify la inyecta en el despliegue). */
function netlifyDatabaseUrl(): string | null {
  if (isTest) {
    return null;
  }
  try {
    return getConnectionString();
  } catch {
    return null;
  }
}

/** URLs públicas del despliegue en Netlify (producción, rama o deploy preview), si existen. */
const netlifyOrigins = (isTest ? [] : [process.env['URL'], process.env['DEPLOY_PRIME_URL'], process.env['DEPLOY_URL']])
  .map((value) => value?.trim().replace(/\/+$/, ''))
  .filter((value): value is string => Boolean(value));

const configuredOrigins = list(process.env['CORS_ORIGIN'] ?? process.env['CORS_ORIGINS']);
const corsOrigins: string[] = [
  ...new Set([...(configuredOrigins.length > 0 ? configuredOrigins : [DEFAULT_CORS_ORIGIN]), ...netlifyOrigins]),
];
const frontendUrl = process.env['FRONTEND_URL']?.trim() || DEFAULT_CORS_ORIGIN;
const databaseUrl = process.env['DATABASE_URL']?.trim() || netlifyDatabaseUrl();
const jwtSecret = process.env['JWT_SECRET']?.trim() || null;
const googleClientId = process.env['GOOGLE_CLIENT_ID']?.trim() || null;
const googleClientSecret = process.env['GOOGLE_CLIENT_SECRET']?.trim() || null;
const googleRedirectUri =
  process.env['GOOGLE_REDIRECT_URI']?.trim() || 'http://localhost:3000/api/auth/google/callback';
const supabaseUrl = process.env['SUPABASE_URL']?.trim() || null;
const supabasePublishableKey = process.env['SUPABASE_PUBLISHABLE_KEY']?.trim() || null;

export const config = {
  port: Number(process.env['PORT']) || 3000,
  corsOrigins,
  frontendUrl,
  databaseUrl,
  jwtSecret,
  googleClientId,
  googleClientSecret,
  googleRedirectUri,
  // Supabase Auth: la publishable key basta para validar el access token del usuario.
  // No se usa la secret/service_role key y no se guarda ningún secreto en el frontend.
  supabaseUrl,
  supabasePublishableKey,
  isProduction: process.env['NODE_ENV'] === 'production',
  sessionCookieName: 'obp_session',
  oauthCookieName: 'obp_oauth',
  // Sesión de 24 h: la cookie (maxAge) y el JWT (exp) usan este mismo valor.
  sessionMaxAgeSeconds: 24 * 60 * 60,
  oauthMaxAgeSeconds: 10 * 60,
  rateLimit: {
    windowMs: 60_000,
    max: 120,
  },
} as const;

/** El login solo se anuncia como disponible si están las tres credenciales y el secreto de sesión. */
export function isGoogleConfigured(): boolean {
  return Boolean(config.googleClientId && config.googleClientSecret && config.jwtSecret);
}

/**
 * Supabase Auth es el proveedor de identidad principal cuando hay URL de proyecto y
 * clave publicable. No requiere la secret/service_role key: el backend solo valida el
 * access token del usuario contra /auth/v1/user.
 */
export function isSupabaseConfigured(): boolean {
  return Boolean(config.supabaseUrl && config.supabasePublishableKey);
}

export function isAuthConfigured(): boolean {
  return Boolean(config.jwtSecret);
}

/** La persistencia online solo se activa con una cadena de PostgreSQL. */
export function isPersistenceConfigured(): boolean {
  return config.databaseUrl !== null;
}

/**
 * Un Origin es de confianza si está en la lista blanca o si coincide con el propio host
 * de la petición (frontend y backend servidos desde el mismo dominio, como en Netlify).
 */
export function isTrustedOrigin(origin: string, host: string | undefined): boolean {
  if (config.corsOrigins.includes(origin)) {
    return true;
  }
  if (!host) {
    return false;
  }
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
