import { describe, expect, it } from 'vitest';
import { BALANCE, listCharacters } from '../src/index.js';

/**
 * Regresión de la segunda ronda de balance (docs/design/balance-combate.md, sección 3.7).
 *
 * Fija las estadísticas y potencias aprobadas para los 12 personajes. Cualquier cambio
 * futuro de datos debe actualizar esta prueba de forma consciente.
 */
const APPROVED: Record<
  string,
  {
    stats: { maxHp: number; attack: number; defense: number; speed: number };
    basic: number;
    skills: [number, number];
    ultimate: number;
  }
> = {
  'monkey-d-luffy': { stats: { maxHp: 130, attack: 78, defense: 52, speed: 74 }, basic: 38, skills: [60, 68], ultimate: 110 },
  'roronoa-zoro': { stats: { maxHp: 124, attack: 86, defense: 56, speed: 70 }, basic: 40, skills: [66, 62], ultimate: 112 },
  sanji: { stats: { maxHp: 118, attack: 80, defense: 50, speed: 84 }, basic: 38, skills: [66, 60], ultimate: 106 },
  nami: { stats: { maxHp: 114, attack: 98, defense: 46, speed: 98 }, basic: 44, skills: [80, 78], ultimate: 118 },
  'trafalgar-law': { stats: { maxHp: 116, attack: 74, defense: 54, speed: 78 }, basic: 40, skills: [60, 66], ultimate: 108 },
  'portgas-d-ace': { stats: { maxHp: 130, attack: 84, defense: 52, speed: 72 }, basic: 40, skills: [64, 62], ultimate: 112 },
  crocodile: { stats: { maxHp: 120, attack: 70, defense: 60, speed: 62 }, basic: 38, skills: [62, 60], ultimate: 108 },
  enel: { stats: { maxHp: 126, attack: 80, defense: 48, speed: 84 }, basic: 40, skills: [64, 66], ultimate: 110 },
  'donquixote-doflamingo': { stats: { maxHp: 126, attack: 80, defense: 56, speed: 76 }, basic: 38, skills: [62, 64], ultimate: 110 },
  'charlotte-katakuri': { stats: { maxHp: 132, attack: 78, defense: 62, speed: 66 }, basic: 40, skills: [62, 64], ultimate: 110 },
  shanks: { stats: { maxHp: 124, attack: 80, defense: 54, speed: 64 }, basic: 42, skills: [66, 70], ultimate: 112 },
  kaido: { stats: { maxHp: 134, attack: 82, defense: 58, speed: 56 }, basic: 38, skills: [62, 60], ultimate: 104 },
};

describe('datos de balance aprobados (ronda 2)', () => {
  it('fija estadísticas y potencias de los 12 personajes', () => {
    const characters = new Map(listCharacters().map((character) => [character.id, character]));

    for (const [characterId, expected] of Object.entries(APPROVED)) {
      const character = characters.get(characterId);
      expect(character, `falta el personaje ${characterId}`).toBeDefined();
      expect(character?.stats, `stats de ${characterId}`).toEqual(expected.stats);
      expect(character?.basicAttack.power, `básico de ${characterId}`).toBe(expected.basic);
      expect(character?.skills.map((skill) => skill.power), `especiales de ${characterId}`).toEqual(expected.skills);
      expect(character?.ultimate.power, `definitiva de ${characterId}`).toBe(expected.ultimate);
    }
  });

  it('mantiene conquerorStunChance en 0,25', () => {
    expect(BALANCE.conquerorStunChance).toBe(0.25);
  });

  it('conserva la identidad frágil de Nami y el mayor HP de Kaido', () => {
    const characters = listCharacters();
    const minHp = Math.min(...characters.map((character) => character.stats.maxHp));
    const minDefense = Math.min(...characters.map((character) => character.stats.defense));
    const maxHp = Math.max(...characters.map((character) => character.stats.maxHp));

    const nami = characters.find((character) => character.id === 'nami');
    const kaido = characters.find((character) => character.id === 'kaido');
    expect(nami?.stats.maxHp).toBe(minHp);
    expect(nami?.stats.defense).toBe(minDefense);
    expect(kaido?.stats.maxHp).toBe(maxHp);

    for (const character of characters) {
      expect(character.stats.maxHp).toBeGreaterThanOrEqual(90);
      expect(character.stats.maxHp).toBeLessThanOrEqual(160);
      expect(character.stats.attack).toBeGreaterThanOrEqual(40);
      expect(character.stats.attack).toBeLessThanOrEqual(100);
      expect(character.stats.defense).toBeGreaterThanOrEqual(35);
      expect(character.stats.defense).toBeLessThanOrEqual(90);
      expect(character.stats.speed).toBeGreaterThanOrEqual(50);
      expect(character.stats.speed).toBeLessThanOrEqual(100);
    }
  });
});
