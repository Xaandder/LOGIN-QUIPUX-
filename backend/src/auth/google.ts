import { createHash, randomBytes } from 'node:crypto';
import { OAuth2Client, type TokenPayload } from 'google-auth-library';
import { config } from '../config.js';

const GOOGLE_AUTHORIZATION_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_ISSUERS = new Set(['https://accounts.google.com', 'accounts.google.com']);

export interface OAuthPkce {
  state: string;
  nonce: string;
  codeVerifier: string;
  codeChallenge: string;
}

export function createOAuthPkce(): OAuthPkce {
  const state = randomBytes(24).toString('base64url');
  const nonce = randomBytes(24).toString('base64url');
  const codeVerifier = randomBytes(32).toString('base64url');
  const codeChallenge = createHash('sha256').update(codeVerifier).digest('base64url');
  return { state, nonce, codeVerifier, codeChallenge };
}

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(config.googleClientId && config.googleClientSecret && config.jwtSecret);
}

export function buildGoogleAuthorizationUrl(pkce: OAuthPkce): string {
  if (!config.googleClientId) {
    throw new Error('GOOGLE_CLIENT_ID no está configurado.');
  }
  const params = new URLSearchParams({
    client_id: config.googleClientId,
    redirect_uri: config.googleRedirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state: pkce.state,
    nonce: pkce.nonce,
    code_challenge: pkce.codeChallenge,
    code_challenge_method: 'S256',
    access_type: 'online',
    prompt: 'select_account',
  });
  return `${GOOGLE_AUTHORIZATION_URL}?${params.toString()}`;
}

export interface GoogleIdentity {
  sub: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
}

/**
 * Intercambia el authorization code con PKCE y verifica el id_token:
 * firma de Google, iss, aud, exp (los valida la librería), nonce y email verificado.
 */
export async function exchangeGoogleCode(input: {
  code: string;
  codeVerifier: string;
  expectedNonce: string;
}): Promise<GoogleIdentity> {
  if (!config.googleClientId || !config.googleClientSecret) {
    throw new Error('Google OAuth no está configurado.');
  }
  const client = new OAuth2Client({
    clientId: config.googleClientId,
    clientSecret: config.googleClientSecret,
    redirectUri: config.googleRedirectUri,
  });
  const { tokens } = await client.getToken({
    code: input.code,
    codeVerifier: input.codeVerifier,
    redirect_uri: config.googleRedirectUri,
  });
  if (!tokens.id_token) {
    throw new Error('Google no devolvió id_token.');
  }
  const ticket = await client.verifyIdToken({
    idToken: tokens.id_token,
    audience: config.googleClientId,
  });
  const payload: TokenPayload | undefined = ticket.getPayload();
  if (!payload) {
    throw new Error('id_token sin payload.');
  }
  if (!payload.iss || !GOOGLE_ISSUERS.has(payload.iss)) {
    throw new Error('Emisor de Google no válido.');
  }
  if (payload.nonce !== input.expectedNonce) {
    throw new Error('Nonce de Google no válido.');
  }
  if (!payload.sub || !payload.email) {
    throw new Error('id_token sin sub o email.');
  }
  if (payload.email_verified !== true) {
    throw new Error('El email de Google no está verificado.');
  }
  return {
    sub: payload.sub,
    email: payload.email,
    displayName: payload.name?.trim() || payload.email.split('@')[0] || 'Jugador',
    avatarUrl: payload.picture ?? null,
  };
}
