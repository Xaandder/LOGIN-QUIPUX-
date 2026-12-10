import { config, isSupabaseConfigured } from '../config.js';

/** Tope defensivo: un access token de Supabase ronda el millar de caracteres. */
export const MAX_SUPABASE_TOKEN_LENGTH = 4096;

/** Tiempo máximo de espera contra Supabase para no colgar la petición del cliente. */
export const SUPABASE_TIMEOUT_MS = 5000;

/**
 * Identidad verificada por Supabase. `supabaseUserId` es el `id` del usuario en
 * Supabase; `googleSub` sale de una identidad de Google verificada, no de
 * `user_metadata` (editable por el usuario).
 */
export interface SupabaseIdentity {
  supabaseUserId: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  googleSub: string | null;
}

/**
 * Extrae el token de una cabecera `Authorization: Bearer <token>`.
 * Devuelve null si no hay cabecera, el esquema no es Bearer o el token está vacío.
 */
export function readBearerToken(header: string | undefined): string | null {
  if (!header) {
    return null;
  }
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
  return match?.[1] ?? null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** Email verificado por Supabase/Google. Sin confirmación no se vincula ninguna cuenta. */
function isEmailConfirmed(payload: Record<string, unknown>): boolean {
  return nonEmptyString(payload['email_confirmed_at']) !== null || nonEmptyString(payload['confirmed_at']) !== null;
}

/**
 * `googleSub` sale de las identidades verificadas por Supabase, no de `user_metadata`,
 * que el propio usuario puede editar. Si no hay identidad de Google, queda en null.
 */
function googleSubFrom(payload: Record<string, unknown>): string | null {
  const identities = payload['identities'];
  if (!Array.isArray(identities)) {
    return null;
  }
  for (const identity of identities) {
    if (!isRecord(identity) || identity['provider'] !== 'google') {
      continue;
    }
    const identityData = isRecord(identity['identity_data']) ? identity['identity_data'] : {};
    const sub =
      nonEmptyString(identity['provider_id']) ??
      nonEmptyString(identityData['sub']) ??
      nonEmptyString(identity['id']);
    if (sub) {
      return sub;
    }
  }
  return null;
}

/** Convierte el cuerpo de /auth/v1/user en una identidad tipada, o null si no es válido. */
function toIdentity(payload: unknown): SupabaseIdentity | null {
  if (!isRecord(payload)) {
    return null;
  }
  const supabaseUserId = nonEmptyString(payload['id']) ?? nonEmptyString(payload['sub']);
  const email = nonEmptyString(payload['email']);
  if (!supabaseUserId || !email || !isEmailConfirmed(payload)) {
    return null;
  }
  const metadata = isRecord(payload['user_metadata']) ? payload['user_metadata'] : {};
  const fallbackName = email.split('@')[0] || 'Jugador';
  return {
    supabaseUserId,
    email,
    displayName:
      nonEmptyString(metadata['full_name']) ?? nonEmptyString(metadata['name']) ?? fallbackName,
    avatarUrl: nonEmptyString(metadata['avatar_url']) ?? nonEmptyString(metadata['picture']),
    googleSub: googleSubFrom(payload),
  };
}

/**
 * Valida un access token de Supabase contra `GET ${SUPABASE_URL}/auth/v1/user`.
 *
 * La publishable key identifica el proyecto (cabecera `apikey`); el access token del
 * usuario va en `Authorization`. Devuelve null ante cualquier fallo: configuración
 * ausente, token vacío o demasiado largo, 401/403, respuesta no JSON, red caída o
 * timeout. Nunca registra el token ni el cuerpo de la respuesta.
 */
export async function verifySupabaseAccessToken(token: string): Promise<SupabaseIdentity | null> {
  if (!isSupabaseConfigured() || !config.supabaseUrl || !config.supabasePublishableKey) {
    return null;
  }
  const trimmed = token.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_SUPABASE_TOKEN_LENGTH) {
    return null;
  }

  const base = config.supabaseUrl.replace(/\/+$/, '');
  let response: Response;
  try {
    response = await fetch(`${base}/auth/v1/user`, {
      method: 'GET',
      headers: {
        apikey: config.supabasePublishableKey,
        authorization: `Bearer ${trimmed}`,
        accept: 'application/json',
      },
      signal: AbortSignal.timeout(SUPABASE_TIMEOUT_MS),
    });
  } catch {
    // Red caída, DNS, timeout o URL inválida: se trata como token no verificable.
    return null;
  }

  if (!response.ok) {
    return null;
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return null;
  }
  return toIdentity(payload);
}
