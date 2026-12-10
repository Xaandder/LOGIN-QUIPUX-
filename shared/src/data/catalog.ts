import type { CharacterDefinition } from '../types.js';
import { monkeyDLuffy } from './characters/monkey-d-luffy.js';
import { roronoaZoro } from './characters/roronoa-zoro.js';
import { sanji } from './characters/sanji.js';
import { nami } from './characters/nami.js';
import { trafalgarLaw } from './characters/trafalgar-law.js';
import { portgasDAce } from './characters/portgas-d-ace.js';
import { crocodile } from './characters/crocodile.js';
import { enel } from './characters/enel.js';
import { donquixoteDoflamingo } from './characters/donquixote-doflamingo.js';
import { charlotteKatakuri } from './characters/charlotte-katakuri.js';
import { shanks } from './characters/shanks.js';
import { kaido } from './characters/kaido.js';

/**
 * Catálogo de personajes. Para añadir un personaje: crear su archivo en
 * data/characters/, importarlo aquí y añadir su id a config/progression.ts.
 */
export const CHARACTERS: readonly CharacterDefinition[] = [
  monkeyDLuffy,
  roronoaZoro,
  sanji,
  nami,
  trafalgarLaw,
  portgasDAce,
  crocodile,
  enel,
  donquixoteDoflamingo,
  charlotteKatakuri,
  shanks,
  kaido,
];

export function listCharacters(): readonly CharacterDefinition[] {
  return CHARACTERS;
}

export function getCharacter(id: string): CharacterDefinition | undefined {
  return CHARACTERS.find((character) => character.id === id);
}
