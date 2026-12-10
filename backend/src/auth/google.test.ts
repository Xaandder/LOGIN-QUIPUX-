import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/*
 * DOBLE de google-auth-library: no hay credenciales reales ni red. Las credenciales
 * de abajo son ficticias y solo existen dentro de este proceso de prueba.
 */
const doubles = vi.hoisted(() => {
  process.env['GOOGLE_CLIENT_ID'] = 'test-client-id.apps.googleusercontent.com';
  process.env['GOOGLE_CLIENT_SECRET'] = 'test-client-secret-ficticio';
  return {
    getToken: vi.fn(),
    verifyIdToken: vi.fn(),
    constructorOptions: [] as unknown[],
  };
});

vi.mock('google-auth-library', () => ({
  OAuth2Client: class FakeOAuth2Client {
    constructor(options: unknown) {
      doubles.constructorOptions.push(options);
    }
    getToken(args: unknown) {
      return doubles.getToken(args);
    }
    verifyIdToken(args: unknown) {
      return doubles.verifyIdToken(args);
    }
  },
}));

import { buildGoogleAuthorizationUrl, createOAuthPkce, exchangeGoogleCode } from './google.js';

const CLIENT_ID = 'test-client-id.apps.googleusercontent.com';

function validPayload(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    iss: 'https://accounts.google.com',
    aud: CLIENT_ID,
    sub: '1234567890',
    email: 'luffy@example.test',
    email_verified: true,
    nonce: 'nonce-esperado',
    name: 'Monkey D. Luffy',
    picture: 'https://example.test/avatar.png',
    ...overrides,
  };
}

/** `idToken: null` simula que Google no devuelve id_token (un default de parámetro no serviría con undefined). */
function mockGoogle(payload: Record<string, unknown> | undefined, idToken: string | null = 'id-token-ficticio') {
  doubles.getToken.mockResolvedValue({ tokens: { id_token: idToken ?? undefined } });
  doubles.verifyIdToken.mockResolvedValue({ getPayload: () => payload });
}

const exchangeInput = {
  code: 'codigo-de-autorizacion-ficticio',
  codeVerifier: 'verificador-pkce-ficticio-de-prueba-con-longitud-suficiente',
  expectedNonce: 'nonce-esperado',
};

beforeEach(() => {
  doubles.getToken.mockReset();
  doubles.verifyIdToken.mockReset();
  doubles.constructorOptions.length = 0;
});

describe('PKCE y parámetros de autorización', () => {
  it('el code_challenge es el SHA-256 en base64url del code_verifier (S256)', () => {
    const pkce = createOAuthPkce();
    const expected = createHash('sha256').update(pkce.codeVerifier).digest('base64url');
    expect(pkce.codeChallenge).toBe(expected);
    expect(pkce.codeVerifier.length).toBeGreaterThanOrEqual(43);
    expect(pkce.codeVerifier).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it('state y nonce son valores distintos y no repetidos entre intentos', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 50; i += 1) {
      const pkce = createOAuthPkce();
      seen.add(pkce.state);
      seen.add(pkce.nonce);
      expect(pkce.state).not.toBe(pkce.nonce);
    }
    expect(seen.size).toBe(100);
  });

  it('la URL de autorización usa S256, state, nonce y scopes mínimos sin secreto', () => {
    const pkce = createOAuthPkce();
    const url = new URL(buildGoogleAuthorizationUrl(pkce));
    expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(url.searchParams.get('code_challenge')).toBe(pkce.codeChallenge);
    expect(url.searchParams.get('state')).toBe(pkce.state);
    expect(url.searchParams.get('nonce')).toBe(pkce.nonce);
    expect(url.searchParams.get('response_type')).toBe('code');
    expect(url.searchParams.get('scope')).toBe('openid email profile');
    expect(url.searchParams.get('client_id')).toBe(CLIENT_ID);
    expect(url.toString()).not.toContain('client_secret');
    expect(url.toString()).not.toContain(pkce.codeVerifier);
  });
});

describe('intercambio del código y verificación del id_token (con doble)', () => {
  it('acepta un id_token válido y devuelve la identidad mínima', async () => {
    mockGoogle(validPayload());
    const identity = await exchangeGoogleCode(exchangeInput);
    expect(identity).toEqual({
      sub: '1234567890',
      email: 'luffy@example.test',
      displayName: 'Monkey D. Luffy',
      avatarUrl: 'https://example.test/avatar.png',
    });
  });

  it('envía el code_verifier y el redirect_uri al intercambio', async () => {
    mockGoogle(validPayload());
    await exchangeGoogleCode(exchangeInput);
    expect(doubles.getToken).toHaveBeenCalledWith(
      expect.objectContaining({
        code: exchangeInput.code,
        codeVerifier: exchangeInput.codeVerifier,
        redirect_uri: 'http://localhost:3000/api/auth/google/callback',
      }),
    );
  });

  it('verifica el id_token con el client_id como audiencia', async () => {
    mockGoogle(validPayload());
    await exchangeGoogleCode(exchangeInput);
    expect(doubles.verifyIdToken).toHaveBeenCalledWith({
      idToken: 'id-token-ficticio',
      audience: CLIENT_ID,
    });
  });

  it('acepta el emisor sin prefijo https (accounts.google.com)', async () => {
    mockGoogle(validPayload({ iss: 'accounts.google.com' }));
    await expect(exchangeGoogleCode(exchangeInput)).resolves.toMatchObject({ sub: '1234567890' });
  });

  it('rechaza un nonce distinto al guardado en la cookie', async () => {
    mockGoogle(validPayload({ nonce: 'nonce-de-otra-sesion' }));
    await expect(exchangeGoogleCode(exchangeInput)).rejects.toThrow('Nonce de Google no válido.');
  });

  it('rechaza un id_token sin nonce', async () => {
    const { nonce: _omitted, ...withoutNonce } = validPayload();
    void _omitted;
    mockGoogle(withoutNonce);
    await expect(exchangeGoogleCode(exchangeInput)).rejects.toThrow('Nonce de Google no válido.');
  });

  it('rechaza un emisor que no es Google', async () => {
    mockGoogle(validPayload({ iss: 'https://accounts.google.com.evil.example' }));
    await expect(exchangeGoogleCode(exchangeInput)).rejects.toThrow('Emisor de Google no válido.');
  });

  it('rechaza un id_token sin emisor', async () => {
    const { iss: _omitted, ...withoutIss } = validPayload();
    void _omitted;
    mockGoogle(withoutIss);
    await expect(exchangeGoogleCode(exchangeInput)).rejects.toThrow('Emisor de Google no válido.');
  });

  it('rechaza un email no verificado', async () => {
    mockGoogle(validPayload({ email_verified: false }));
    await expect(exchangeGoogleCode(exchangeInput)).rejects.toThrow('no está verificado');
  });

  it('rechaza un id_token sin sub', async () => {
    const { sub: _omitted, ...withoutSub } = validPayload();
    void _omitted;
    mockGoogle(withoutSub);
    await expect(exchangeGoogleCode(exchangeInput)).rejects.toThrow('sin sub o email');
  });

  it('rechaza cuando Google no devuelve id_token', async () => {
    mockGoogle(validPayload(), null);
    await expect(exchangeGoogleCode(exchangeInput)).rejects.toThrow('no devolvió id_token');
  });

  it('propaga el rechazo de la librería (por ejemplo, audiencia incorrecta)', async () => {
    doubles.getToken.mockResolvedValue({ tokens: { id_token: 'id-token-ficticio' } });
    doubles.verifyIdToken.mockRejectedValue(new Error('Wrong recipient, payload audience != requiredAudience'));
    await expect(exchangeGoogleCode(exchangeInput)).rejects.toThrow('Wrong recipient');
  });

  it('propaga el rechazo del intercambio (por ejemplo, PKCE incorrecto)', async () => {
    doubles.getToken.mockRejectedValue(new Error('invalid_grant'));
    await expect(exchangeGoogleCode(exchangeInput)).rejects.toThrow('invalid_grant');
    expect(doubles.verifyIdToken).not.toHaveBeenCalled();
  });

  it('usa el client_id y el client_secret solo en el cliente del servidor', async () => {
    mockGoogle(validPayload());
    await exchangeGoogleCode(exchangeInput);
    expect(doubles.constructorOptions[0]).toMatchObject({
      clientId: CLIENT_ID,
      clientSecret: 'test-client-secret-ficticio',
    });
  });

  it('usa el nombre de correo como nombre visible si Google no envía name', async () => {
    mockGoogle(validPayload({ name: undefined }));
    const identity = await exchangeGoogleCode(exchangeInput);
    expect(identity.displayName).toBe('luffy');
  });

  // Solo se acepta email_verified === true: un payload sin ese campo se rechaza.
  it('rechaza un id_token que no declara email_verified como true', async () => {
    mockGoogle(validPayload({ email_verified: undefined }));
    await expect(exchangeGoogleCode(exchangeInput)).rejects.toThrow();
  });
});
