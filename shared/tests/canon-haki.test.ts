import { describe, expect, it } from 'vitest';
import { HAKI, getCharacter } from '../src/index.js';

/**
 * Regresión del canon de Haki aplicado el 6 de diciembre de 2026
 * (docs/design/personajes-canon.md, sección 4.1 y 4.4).
 *
 * Si alguien vuelve a dejar estos valores como estaban, esta prueba falla.
 */
describe('canon de Haki', () => {
  it('fija el Haki correcto de Zoro, Sanji, Katakuri, Kaido, Ace y Enel', () => {
    const expectedHaki: Record<string, string[]> = {
      'roronoa-zoro': ['observacion', 'armamento', 'conquistador'],
      sanji: ['observacion', 'armamento', 'conquistador'],
      'charlotte-katakuri': ['observacion', 'armamento', 'conquistador'],
      kaido: ['observacion', 'armamento', 'conquistador'],
      'portgas-d-ace': ['armamento', 'conquistador'],
      enel: ['observacion'],
    };

    for (const [characterId, expected] of Object.entries(expectedHaki)) {
      const character = getCharacter(characterId);
      expect(character, `falta el personaje ${characterId}`).toBeDefined();
      expect(character?.haki, `Haki de ${characterId}`).toEqual(expected);
    }
  });

  it('Enel no tiene Armamento ni Conquistador', () => {
    const enel = getCharacter('enel');
    expect(enel).toBeDefined();
    expect(enel?.haki).not.toContain('armamento');
    expect(enel?.haki).not.toContain('conquistador');
  });

  it('el texto de Conquistador menciona habilidades especiales y definitivas', () => {
    expect(HAKI.conquistador.mechanic).toMatch(/especiales/i);
    expect(HAKI.conquistador.mechanic).toMatch(/definitivas/i);
  });
});
