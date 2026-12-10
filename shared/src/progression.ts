import { PROGRESSION } from './config/progression.js';

export interface UnlockRule {
  characterId: string;
  requiredWins: number;
}

export function getUnlockRules(): UnlockRule[] {
  return [
    ...PROGRESSION.initialCharacterIds.map((characterId) => ({ characterId, requiredWins: 0 })),
    ...PROGRESSION.unlocks.map((unlock) => ({ characterId: unlock.characterId, requiredWins: unlock.requiredWins })),
  ];
}

/** Personajes desbloqueados con un número de victorias dado, en orden de catálogo. */
export function getUnlockedCharacterIds(wins: number): string[] {
  return getUnlockRules()
    .filter((rule) => wins >= rule.requiredWins)
    .map((rule) => rule.characterId);
}

/** Siguiente desbloqueo pendiente, o null si ya están todos. */
export function getNextUnlock(wins: number): { characterId: string; requiredWins: number; remainingWins: number } | null {
  const next = PROGRESSION.unlocks.find((unlock) => unlock.requiredWins > wins);
  if (!next) {
    return null;
  }
  return {
    characterId: next.characterId,
    requiredWins: next.requiredWins,
    remainingWins: next.requiredWins - wins,
  };
}

export function getRequiredWins(characterId: string): number | null {
  const rule = getUnlockRules().find((candidate) => candidate.characterId === characterId);
  return rule ? rule.requiredWins : null;
}
