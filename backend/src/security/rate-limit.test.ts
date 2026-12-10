import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RateLimiter, RATE_RULES } from '../realtime/rate-limit.js';
import { RealtimeError, toGameError } from '../realtime/errors.js';

/** Reloj controlado por la prueba: nada depende del tiempo real. */
function controlledClock(start = 1_000_000) {
  let now = start;
  return {
    now: () => now,
    advance(ms: number) {
      now += ms;
    },
  };
}

describe('RateLimiter por socket y acción', () => {
  it('permite hasta el máximo dentro de la ventana y bloquea el siguiente', () => {
    const clock = controlledClock();
    const limiter = new RateLimiter(clock.now);
    const rule = { max: 3, windowMs: 1_000 };
    expect([1, 2, 3, 4].map(() => limiter.consume('s1:battle:action', rule))).toEqual([true, true, true, false]);
  });

  it('recupera capacidad cuando la ventana deslizante deja salir los intentos antiguos', () => {
    const clock = controlledClock();
    const limiter = new RateLimiter(clock.now);
    const rule = { max: 2, windowMs: 1_000 };
    limiter.consume('k', rule);
    limiter.consume('k', rule);
    expect(limiter.consume('k', rule)).toBe(false);
    clock.advance(1_000);
    expect(limiter.consume('k', rule)).toBe(true);
  });

  it('los intentos rechazados no alargan el bloqueo', () => {
    const clock = controlledClock();
    const limiter = new RateLimiter(clock.now);
    const rule = { max: 1, windowMs: 1_000 };
    expect(limiter.consume('k', rule)).toBe(true);
    clock.advance(500);
    expect(limiter.consume('k', rule)).toBe(false);
    clock.advance(500);
    expect(limiter.consume('k', rule)).toBe(true);
  });

  it('las claves son independientes: un socket no consume el cupo de otro', () => {
    const limiter = new RateLimiter(controlledClock().now);
    const rule = { max: 1, windowMs: 1_000 };
    expect(limiter.consume('socket-a:battle:action', rule)).toBe(true);
    expect(limiter.consume('socket-b:battle:action', rule)).toBe(true);
    expect(limiter.consume('socket-a:battle:action', rule)).toBe(false);
  });

  it('forget libera los contadores de un socket desconectado y deja los demás', () => {
    const limiter = new RateLimiter(controlledClock().now);
    const rule = { max: 1, windowMs: 60_000 };
    limiter.consume('socket-a:battle:action', rule);
    limiter.consume('socket-a:room:create', rule);
    limiter.consume('socket-b:battle:action', rule);

    limiter.forget('socket-a');

    expect(limiter.consume('socket-a:battle:action', rule)).toBe(true);
    expect(limiter.consume('socket-b:battle:action', rule)).toBe(false);
  });

  it('forget no confunde un prefijo parecido (socket-1 no borra socket-10)', () => {
    const limiter = new RateLimiter(controlledClock().now);
    const rule = { max: 1, windowMs: 60_000 };
    limiter.consume('socket-10:battle:action', rule);
    limiter.forget('socket-1');
    expect(limiter.consume('socket-10:battle:action', rule)).toBe(false);
  });

  it('las reglas del servidor mantienen los valores de seguridad acordados', () => {
    expect(RATE_RULES.roomCreate).toEqual({ max: 5, windowMs: 10_000 });
    expect(RATE_RULES.battleAction).toEqual({ max: 5, windowMs: 1_000 });
  });
});

describe('conversión de errores a respuesta del protocolo', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('un RealtimeError conserva su código y su mensaje controlado', () => {
    expect(toGameError(new RealtimeError('ROOM_NOT_FOUND'))).toEqual({
      code: 'ROOM_NOT_FOUND',
      message: 'No existe ninguna sala con ese código.',
    });
  });

  it('un error inesperado devuelve INTERNAL_ERROR sin el mensaje ni la pila originales', () => {
    const secret = 'postgresql://usuario:clave-interna@db.internal:5432/produccion';
    const response = toGameError(new Error(secret));
    expect(response).toEqual({ code: 'INTERNAL_ERROR', message: 'Error interno del servidor.' });
    expect(JSON.stringify(response)).not.toContain('clave-interna');
    expect(JSON.stringify(response)).not.toContain('db.internal');
  });

  it('un valor no-Error lanzado también se convierte sin filtrarlo', () => {
    expect(toGameError('texto con detalle interno').code).toBe('INTERNAL_ERROR');
    expect(toGameError(undefined).code).toBe('INTERNAL_ERROR');
  });
});
