import { describe, expect, it } from 'vitest';
import {
  PROGRESSION,
  getNextUnlock,
  getRequiredWins,
  getUnlockRules,
  getUnlockedCharacterIds,
  listCharacters,
} from '../src/index.js';
import { isBattleAction, isRoomCode, sanitizeDisplayName } from '../src/validation.js';

describe('progresión', () => {
  it('empieza con los cuatro personajes iniciales', () => {
    expect(getUnlockedCharacterIds(0)).toEqual(PROGRESSION.initialCharacterIds);
  });

  it('desbloquea cada personaje al alcanzar su umbral', () => {
    for (const unlock of PROGRESSION.unlocks) {
      expect(getUnlockedCharacterIds(unlock.requiredWins)).toContain(unlock.characterId);
      expect(getUnlockedCharacterIds(unlock.requiredWins - 1)).not.toContain(unlock.characterId);
    }
  });

  it('incluye el catálogo completo cuando se superan todos los umbrales', () => {
    const maxWins = Math.max(...PROGRESSION.unlocks.map((unlock) => unlock.requiredWins));
    expect(getUnlockedCharacterIds(maxWins)).toHaveLength(listCharacters().length);
  });

  it('todos los personajes del catálogo tienen una regla', () => {
    for (const character of listCharacters()) {
      expect(getRequiredWins(character.id)).not.toBeNull();
      expect(getUnlockRules().some((rule) => rule.characterId === character.id)).toBe(true);
    }
  });

  it('calcula el siguiente desbloqueo y las victorias restantes', () => {
    const next = getNextUnlock(0);
    expect(next).not.toBeNull();
    expect(next?.remainingWins).toBe(next?.requiredWins);
  });

  it('no propone más desbloqueos cuando ya están todos', () => {
    const maxWins = Math.max(...PROGRESSION.unlocks.map((unlock) => unlock.requiredWins));
    expect(getNextUnlock(maxWins)).toBeNull();
  });
});

describe('validación de entradas', () => {
  it('acepta acciones con la forma correcta', () => {
    expect(isBattleAction({ type: 'basic' })).toBe(true);
    expect(isBattleAction({ type: 'ultimate' })).toBe(true);
    expect(isBattleAction({ type: 'skill', skillId: 'gomu-gomu-pistol' })).toBe(true);
  });

  it('rechaza acciones mal formadas', () => {
    expect(isBattleAction(null)).toBe(false);
    expect(isBattleAction({ type: 'skill' })).toBe(false);
    expect(isBattleAction({ type: 'skill', skillId: '' })).toBe(false);
    expect(isBattleAction({ type: 'otro' })).toBe(false);
  });

  it('valida códigos de sala sin caracteres ambiguos', () => {
    expect(isRoomCode('ABCDEF')).toBe(true);
    expect(isRoomCode('abc123')).toBe(false);
    expect(isRoomCode('IO0000')).toBe(false);
    expect(isRoomCode('ABC12')).toBe(false);
  });

  it('sanea nombres y aplica el valor por defecto', () => {
    expect(sanitizeDisplayName('  Luffy  ', 'Jugador')).toBe('Luffy');
    expect(sanitizeDisplayName('', 'Jugador')).toBe('Jugador');
    expect(sanitizeDisplayName(42, 'Jugador')).toBe('Jugador');
    expect(sanitizeDisplayName('a'.repeat(80), 'Jugador')).toHaveLength(24);
  });
});
