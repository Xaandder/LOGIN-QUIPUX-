import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import jwt from 'jsonwebtoken';
import {
  getSessionUserId,
  signOAuthCookie,
  signSessionToken,
  verifyOAuthCookie,
  verifySessionToken,
} from './session.js';

/*
 * Pruebas de manipulación de tokens de sesión. Reloj simulado y secreto fijo
 * (lo fija vitest.setup.ts), así que el resultado no depende del momento de ejecución.
 */

const SECRET = process.env['JWT_SECRET'] as string;
const ISSUER = 'one-piece-battle-arena';
const AUDIENCE = 'obp-web';
const FIXED_NOW = new Date('2026-01-01T00:00:00.000Z');

function base64UrlJson(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function decodePayload(token: string): Record<string, unknown> {
  const [, payload] = token.split('.');
  return JSON.parse(Buffer.from(payload ?? '', 'base64url').toString('utf8')) as Record<string, unknown>;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(FIXED_NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('manipulación de tokens de sesión', () => {
  it('acepta un token legítimo mientras está vigente (control positivo)', () => {
    expect(verifySessionToken(signSessionToken('user-1'))).toBe('user-1');
  });

  it('rechaza un token cuyo payload se altera sin re-firmar', () => {
    const token = signSessionToken('user-1');
    const [header, , signature] = token.split('.');
    const forgedPayload = base64UrlJson({ sub: 'admin', iss: ISSUER, aud: AUDIENCE, iat: 1, exp: 9999999999 });
    expect(verifySessionToken(`${header}.${forgedPayload}.${signature}`)).toBeNull();
  });

  it('rechaza un token con un solo carácter de la firma cambiado', () => {
    const token = signSessionToken('user-1');
    const [header, payload, signature = ''] = token.split('.');
    const index = Math.floor(signature.length / 2);
    const flipped = signature[index] === 'A' ? 'B' : 'A';
    const tampered = `${header}.${payload}.${signature.slice(0, index)}${flipped}${signature.slice(index + 1)}`;
    expect(tampered).not.toBe(token);
    expect(verifySessionToken(tampered)).toBeNull();
  });

  it('rechaza un token con algoritmo "none" y firma vacía', () => {
    const payload = { sub: 'admin', iss: ISSUER, aud: AUDIENCE, iat: 1, exp: 9999999999 };
    expect(verifySessionToken(`${base64UrlJson({ alg: 'none', typ: 'JWT' })}.${base64UrlJson(payload)}.`)).toBeNull();
  });

  it('rechaza un token con algoritmo "None" (variante de mayúsculas) sin firma', () => {
    const payload = { sub: 'admin', iss: ISSUER, aud: AUDIENCE, iat: 1, exp: 9999999999 };
    expect(verifySessionToken(`${base64UrlJson({ alg: 'None', typ: 'JWT' })}.${base64UrlJson(payload)}.`)).toBeNull();
  });

  it('rechaza un token HS512 firmado con el mismo secreto (algoritmo fijado a HS256)', () => {
    const token = jwt.sign({}, SECRET, {
      algorithm: 'HS512',
      subject: 'user-1',
      issuer: ISSUER,
      audience: AUDIENCE,
      expiresIn: 300,
    });
    expect(decodePayload(token)['sub']).toBe('user-1');
    expect(verifySessionToken(token)).toBeNull();
  });

  it('rechaza un token RS256 cuya cabecera declara otro algoritmo', () => {
    const token = jwt.sign({}, SECRET, {
      algorithm: 'HS256',
      subject: 'user-1',
      issuer: ISSUER,
      audience: AUDIENCE,
      expiresIn: 300,
    });
    const [, payload, signature] = token.split('.');
    const confused = `${base64UrlJson({ alg: 'RS256', typ: 'JWT' })}.${payload}.${signature}`;
    expect(verifySessionToken(confused)).toBeNull();
  });

  it('rechaza un token expirado y acepta el mismo token justo antes de caducar', () => {
    const token = jwt.sign({}, SECRET, {
      algorithm: 'HS256',
      subject: 'user-1',
      jwtid: 'jti-de-prueba',
      issuer: ISSUER,
      audience: AUDIENCE,
      expiresIn: 60,
    });
    vi.setSystemTime(new Date(FIXED_NOW.getTime() + 59_000));
    expect(verifySessionToken(token)).toBe('user-1');
    vi.setSystemTime(new Date(FIXED_NOW.getTime() + 61_000));
    expect(verifySessionToken(token)).toBeNull();
  });

  it('rechaza un token con exp ya pasado firmado con el secreto correcto', () => {
    const expired = jwt.sign(
      { sub: 'user-1', iss: ISSUER, aud: AUDIENCE, exp: Math.floor(FIXED_NOW.getTime() / 1000) - 1 },
      SECRET,
      { algorithm: 'HS256' },
    );
    expect(verifySessionToken(expired)).toBeNull();
  });

  it('rechaza un token firmado con otro secreto', () => {
    const foreign = jwt.sign({}, 'secreto-ajeno-de-prueba-de-treinta-y-dos', {
      algorithm: 'HS256',
      subject: 'intruso',
      issuer: ISSUER,
      audience: AUDIENCE,
      expiresIn: 300,
    });
    expect(verifySessionToken(foreign)).toBeNull();
  });

  it('rechaza un token de otro emisor aunque esté firmado con el secreto', () => {
    const token = jwt.sign({}, SECRET, {
      algorithm: 'HS256',
      subject: 'user-1',
      issuer: 'otra-aplicacion',
      audience: AUDIENCE,
      expiresIn: 300,
    });
    expect(verifySessionToken(token)).toBeNull();
  });

  it('rechaza un token de otra audiencia aunque esté firmado con el secreto', () => {
    const token = jwt.sign({}, SECRET, {
      algorithm: 'HS256',
      subject: 'user-1',
      issuer: ISSUER,
      audience: 'otra-audiencia',
      expiresIn: 300,
    });
    expect(verifySessionToken(token)).toBeNull();
  });

  it('rechaza un token sin claim sub', () => {
    const token = jwt.sign({}, SECRET, { algorithm: 'HS256', issuer: ISSUER, audience: AUDIENCE, expiresIn: 300 });
    expect(verifySessionToken(token)).toBeNull();
  });

  it('rechaza un token con sub vacío', () => {
    const token = jwt.sign({}, SECRET, {
      algorithm: 'HS256',
      subject: '',
      issuer: ISSUER,
      audience: AUDIENCE,
      expiresIn: 300,
    });
    expect(verifySessionToken(token)).toBeNull();
  });

  it('no acepta un token de OAuth como sesión (tokens de propósito distinto)', () => {
    const oauth = signOAuthCookie({ state: 's', nonce: 'n', codeVerifier: 'v' });
    expect(verifySessionToken(oauth)).toBeNull();
  });

  it('no acepta un token de sesión como cookie de OAuth', () => {
    expect(verifyOAuthCookie(signSessionToken('user-1'))).toBeNull();
  });

  it('rechaza cadenas que no son JWT', () => {
    for (const value of ['', 'abc', 'a.b', 'a.b.c', '....', 'eyJhbGciOiJIUzI1NiJ9.e30.']) {
      expect(verifySessionToken(value)).toBeNull();
    }
  });

  it('getSessionUserId no acepta un token alterado enviado en la cookie', () => {
    const token = signSessionToken('user-1');
    const [header, , signature] = token.split('.');
    const forged = `${header}.${base64UrlJson({ sub: 'admin', iss: ISSUER, aud: AUDIENCE, exp: 9999999999 })}.${signature}`;
    expect(getSessionUserId(`obp_session=${forged}`)).toBeNull();
  });

  it('el token de sesión solo contiene claims mínimos (sin email ni nombre)', () => {
    const claims = Object.keys(decodePayload(signSessionToken('user-1'))).sort();
    expect(claims).toEqual(['aud', 'exp', 'iat', 'iss', 'jti', 'sub']);
  });

  it('el token de sesión caduca en 24 horas (valor actual de configuración)', () => {
    const payload = decodePayload(signSessionToken('user-1'));
    expect((payload['exp'] as number) - (payload['iat'] as number)).toBe(24 * 60 * 60);
  });

  // Pendiente (decisión de producto): la skill recomienda un access token de 15 minutos. Hoy la sesión
  // es de 24 h sin refresh tokens, así que este expected-fail se mantiene hasta implementarlos.
  it.fails('el token de sesión caduca en 15 minutos como máximo (recomendación de la skill, pendiente)', () => {
    const payload = decodePayload(signSessionToken('user-1'));
    expect((payload['exp'] as number) - (payload['iat'] as number)).toBeLessThanOrEqual(15 * 60);
  });

  // verify() aceptaría un token sin exp si la firma es válida; la verificación lo exige.
  it('rechaza un token firmado correctamente pero sin exp', () => {
    const noExp = jwt.sign({}, SECRET, { algorithm: 'HS256', subject: 'user-1', issuer: ISSUER, audience: AUDIENCE });
    expect(verifySessionToken(noExp)).toBeNull();
  });
});
