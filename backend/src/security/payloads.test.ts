import { describe, expect, it } from 'vitest';
import { isBattleAction, isRoomCode, sanitizeDisplayName } from '@obp/shared';
import {
  parseBattleAction,
  parseCharacterId,
  parseCreateRoom,
  parseJoinRoom,
  parseMatchmakingJoin,
  parseReady,
  parseRejoinRoom,
  parseRoomCode,
  parseSelectCharacter,
} from '../realtime/payloads.js';
import { RealtimeError } from '../realtime/errors.js';

/*
 * Payloads maliciosos contra los parsers de tiempo real. Cada entrada debe producir
 * un RealtimeError controlado. Un TypeError o cualquier otro error sin controlar es fallo.
 */

/** Devuelve el código del error lanzado, 'NO_ERROR' si no lanzó, o 'NO_CONTROLADO:<nombre>'. */
function codeOf(fn: () => unknown): string {
  try {
    fn();
    return 'NO_ERROR';
  } catch (error) {
    if (error instanceof RealtimeError) {
      return error.code;
    }
    const name = error instanceof Error ? error.name : typeof error;
    return `NO_CONTROLADO:${name}`;
  }
}

const HUGE = 'A'.repeat(1_000_000);

const BAD_ROOM_CODES: unknown[] = [
  123456,
  null,
  undefined,
  ['ABCDEF'],
  { toString: () => 'ABCDEF' },
  { code: 'ABCDEF' },
  true,
  Symbol('x'),
  'abcdef',
  'ABCDE',
  'ABCDEFG',
  'ABCDEI',
  'ABCDEO',
  'ABCDE0',
  'ABCDE1',
  'ABC DEF',
  'ABCDEF\n',
  '<script>',
  "ABCDE'",
  HUGE,
];

describe('códigos de sala', () => {
  it('rechaza todos los valores incorrectos con INVALID_PAYLOAD, sin errores no controlados', () => {
    for (const value of BAD_ROOM_CODES) {
      expect(codeOf(() => parseRoomCode(value))).toBe('INVALID_PAYLOAD');
      expect(isRoomCode(value)).toBe(false);
    }
  });

  it('acepta un código válido en mayúsculas con el alfabeto permitido', () => {
    expect(parseRoomCode('K7P2QM')).toBe('K7P2QM');
  });
});

describe('identificadores de personaje', () => {
  const badIds: unknown[] = [
    '',
    'monkey-d-luffy ',
    'MONKEY-D-LUFFY',
    'nope',
    '__proto__',
    'constructor',
    'toString',
    'hasOwnProperty',
    'x'.repeat(65),
    HUGE,
    42,
    null,
    ['monkey-d-luffy'],
    { id: 'monkey-d-luffy' },
  ];

  it('rechaza personajes inexistentes, prototipos y tipos incorrectos sin error no controlado', () => {
    for (const id of badIds) {
      const code = codeOf(() => parseCharacterId(id));
      expect(['INVALID_PAYLOAD', 'UNKNOWN_CHARACTER']).toContain(code);
    }
  });

  it('distingue entrada mal formada (INVALID_PAYLOAD) de personaje desconocido (UNKNOWN_CHARACTER)', () => {
    expect(codeOf(() => parseCharacterId(42))).toBe('INVALID_PAYLOAD');
    expect(codeOf(() => parseCharacterId('x'.repeat(65)))).toBe('INVALID_PAYLOAD');
    expect(codeOf(() => parseCharacterId('nope'))).toBe('UNKNOWN_CHARACTER');
    expect(codeOf(() => parseCharacterId('__proto__'))).toBe('UNKNOWN_CHARACTER');
  });

  it('acepta un personaje del catálogo', () => {
    expect(parseCharacterId('kaido')).toBe('kaido');
    expect(parseSelectCharacter({ characterId: 'kaido' })).toBe('kaido');
    expect(parseMatchmakingJoin({ characterId: 'kaido' })).toBe('kaido');
  });
});

describe('cuerpos de evento', () => {
  const badBodies: unknown[] = [null, undefined, [], 'texto', 7, true, () => undefined];

  it('crear sala rechaza cuerpos no objeto y modos desconocidos', () => {
    for (const body of badBodies) {
      expect(codeOf(() => parseCreateRoom(body))).toBe('INVALID_PAYLOAD');
    }
    for (const mode of ['WIFI', 'local', '', null, 1, ['online']]) {
      expect(codeOf(() => parseCreateRoom({ mode, characterId: 'kaido' }))).toBe('INVALID_PAYLOAD');
    }
  });

  it('crear sala rechaza un personaje desconocido aunque el modo sea válido', () => {
    expect(codeOf(() => parseCreateRoom({ mode: 'wifi', characterId: 'nope' }))).toBe('UNKNOWN_CHARACTER');
  });

  it('unirse rechaza cuerpos incompletos o con tipos incorrectos', () => {
    for (const body of badBodies) {
      expect(codeOf(() => parseJoinRoom(body))).toBe('INVALID_PAYLOAD');
    }
    expect(codeOf(() => parseJoinRoom({ code: 123456, characterId: 'kaido' }))).toBe('INVALID_PAYLOAD');
    expect(codeOf(() => parseJoinRoom({ code: 'ABCDEF' }))).toBe('INVALID_PAYLOAD');
    expect(codeOf(() => parseJoinRoom({ code: 'ABCDEF', characterId: { $gt: '' } }))).toBe('INVALID_PAYLOAD');
  });

  it('descarta campos extra al unirse (no pasan al servicio)', () => {
    const parsed = parseJoinRoom({ code: 'ABCDEF', characterId: 'kaido', role: 'host', seat: 0, admin: true });
    expect(Object.keys(parsed).sort()).toEqual(['characterId', 'code', 'name']);
  });

  it('reconexión rechaza tokens no textuales o demasiado largos', () => {
    expect(codeOf(() => parseRejoinRoom({ code: 'ABCDEF', sessionToken: 12 }))).toBe('INVALID_PAYLOAD');
    expect(codeOf(() => parseRejoinRoom({ code: 'ABCDEF', sessionToken: ['t'] }))).toBe('INVALID_PAYLOAD');
    expect(codeOf(() => parseRejoinRoom({ code: 'ABCDEF', sessionToken: 'x'.repeat(129) }))).toBe('INVALID_PAYLOAD');
    expect(codeOf(() => parseRejoinRoom({ code: 'abcdef', sessionToken: 'token' }))).toBe('INVALID_PAYLOAD');
    expect(parseRejoinRoom({ code: 'ABCDEF', sessionToken: 'x'.repeat(128) }).sessionToken).toHaveLength(128);
  });

  it('listo rechaza valores que no son booleanos (incluido "true" como texto)', () => {
    for (const ready of ['true', 'false', 1, 0, null, undefined, [true], { ready: true }]) {
      expect(codeOf(() => parseReady({ ready }))).toBe('INVALID_PAYLOAD');
    }
    expect(parseReady({ ready: true })).toBe(true);
    expect(parseReady({ ready: false })).toBe(false);
  });
});

describe('acciones de combate', () => {
  const badActions: unknown[] = [
    null,
    undefined,
    [],
    'basic',
    7,
    {},
    { type: 'attack' },
    { type: '__proto__' },
    { type: 'skill' },
    { type: 'skill', skillId: 42 },
    { type: 'skill', skillId: '' },
    { type: 'skill', skillId: ['corte-santoryu'] },
    { type: 'skill', skillId: 'x'.repeat(65) },
    { type: 'skill', skillId: HUGE },
    { type: 'BASIC' },
  ];

  it('rechaza formas inválidas de acción con INVALID_PAYLOAD', () => {
    for (const action of badActions) {
      expect(codeOf(() => parseBattleAction(action)), JSON.stringify(action)?.slice(0, 60)).toBe('INVALID_PAYLOAD');
      expect(isBattleAction(action)).toBe(false);
    }
  });

  it('descarta todos los campos extra y reconstruye solo la acción permitida', () => {
    expect(parseBattleAction({ type: 'basic', damage: 999_999, energy: 999 })).toEqual({ type: 'basic' });
    expect(parseBattleAction({ type: 'ultimate', energyCost: 0, hp: 1 })).toEqual({ type: 'ultimate' });
    expect(parseBattleAction({ type: 'skill', skillId: 'corte-santoryu', power: 9999, hp: 1 })).toEqual({
      type: 'skill',
      skillId: 'corte-santoryu',
    });
  });

  it('un skillId que no existe llega al motor, que lo rechaza (ver engine-actions.test.ts)', () => {
    expect(parseBattleAction({ type: 'skill', skillId: 'no-existe' })).toEqual({
      type: 'skill',
      skillId: 'no-existe',
    });
  });
});

describe('texto del usuario (nombres visibles)', () => {
  it('limita el nombre a 24 caracteres aunque llegue una cadena enorme', () => {
    expect(sanitizeDisplayName(HUGE, 'Jugador 1')).toHaveLength(24);
  });

  it('elimina caracteres de control y espacios sobrantes', () => {
    expect(sanitizeDisplayName('  Lu\u0000ffy\n\t  ', 'Jugador 1')).toBe('Luffy');
  });

  it('usa el valor por defecto si el nombre no es texto o queda vacío', () => {
    expect(sanitizeDisplayName(42, 'Jugador 1')).toBe('Jugador 1');
    expect(sanitizeDisplayName({ toString: () => 'x' }, 'Jugador 1')).toBe('Jugador 1');
    expect(sanitizeDisplayName('\u0001\u0002   ', 'Jugador 1')).toBe('Jugador 1');
  });

  it('no interpreta el texto: el HTML llega literal y el cliente lo escapa al pintarlo', () => {
    expect(sanitizeDisplayName('<img src=x onerror=alert(1)>', 'J')).toBe('<img src=x onerror=alert(1)>'.slice(0, 24));
  });
});
