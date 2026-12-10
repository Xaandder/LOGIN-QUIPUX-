/** Un personaje solo puede elegirse si está en la lista de desbloqueados. */
export function isCharacterSelectable(characterId: string, unlockedIds: readonly string[]): boolean {
  return unlockedIds.includes(characterId);
}

/**
 * Selección inicial para un jugador: el desbloqueado en la posición indicada o, si no existe,
 * el primero disponible. Devuelve null si no hay ningún personaje desbloqueado.
 */
export function defaultSelection(unlockedIds: readonly string[], position = 0): string | null {
  return unlockedIds[position] ?? unlockedIds[0] ?? null;
}
