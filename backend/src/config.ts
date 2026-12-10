import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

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

const corsOrigins = list(process.env['CORS_ORIGIN'] ?? process.env['CORS_ORIGINS']);
const frontendUrl = process.env['FRONTEND_URL']?.trim() || DEFAULT_CORS_ORIGIN;
const databaseUrl = process.env['DATABASE_URL']?.trim() || null;
const jwtSecret = process.env['JWT_SECRET']?.trim() || null;
const googleClientId = process.env['GOOGLE_CLIENT_ID']?.trim() || null;
const googleClientSecret = process.env['GOOGLE_CLIENT_SECRET']?.trim() || null;
const googleRedirectUri =
  process.env['GOOGLE_REDIRECT_URI']?.trim() || 'http://localhost:3000/api/auth/google/callback';
const supabaseUrl = process.env['SUPABASE_URL']?.trim() || null;
const supabasePublishableKey = process.env['SUPABASE_PUBLISHABLE_KEY']?.trim() || null;

export const config = {
  port: Number(process.env['PORT']) || 3000,
  corsOrigins: corsOrigins.length > 0 ? corsOrigins : [DEFAULT_CORS_ORIGIN],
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
