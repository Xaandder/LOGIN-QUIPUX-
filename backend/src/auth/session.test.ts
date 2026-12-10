import { describe, expect, it } from 'vitest';
import jwt from 'jsonwebtoken';
import { getSessionUserId, signSessionToken, verifySessionToken } from './session.js';

describe('sesión JWT', () => {
  it('firma y verifica un token propio', () => {
    const token = signSessionToken('user-123');
    expect(verifySessionToken(token)).toBe('user-123');
  });

  it('rechaza un token manipulado', () => {
    const token = signSessionToken('user-123');
    const tampered = `${token.slice(0, -2)}xx`;
    expect(verifySessionToken(tampered)).toBeNull();
  });

  it('rechaza un token firmado con otro secreto', () => {
    const foreign = jwt.sign({}, 'otro-secreto-de-prueba-con-32-caracteres', {
      subject: 'intruso',
      issuer: 'one-piece-battle-arena',
      audience: 'obp-web',
    });
    expect(verifySessionToken(foreign)).toBeNull();
  });

  it('rechaza un token expirado', () => {
    const expired = jwt.sign({}, process.env['JWT_SECRET'] as string, {
      subject: 'user-123',
      issuer: 'one-piece-battle-arena',
      audience: 'obp-web',
      expiresIn: -10,
    });
    expect(verifySessionToken(expired)).toBeNull();
  });

  it('lee la cookie de sesión de la cabecera', () => {
    const token = signSessionToken('user-abc');
    expect(getSessionUserId(`otra=1; obp_session=${token}; x=2`)).toBe('user-abc');
  });

  it('devuelve null sin cookie o con una cookie ajena', () => {
    expect(getSessionUserId(undefined)).toBeNull();
    expect(getSessionUserId('otra=1')).toBeNull();
    expect(getSessionUserId('')).toBeNull();
  });
});
