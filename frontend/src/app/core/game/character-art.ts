import type { HakiType } from '@obp/shared';
import { hakiName } from './game-labels';

/** Los sprites de arena comparten nombre con el retrato y añaden el sufijo `-battle`. */
export function battleSprite(characterId: string): string {
  return `assets/characters/${characterId}-battle.svg`;
}

export function hakiLabels(haki: readonly HakiType[]): string {
  return haki.length > 0 ? haki.map((item) => hakiName(item)).join(' · ') : 'Sin Haki';
}

/**
 * Efecto visual asociado al elemento o a la identidad del personaje. La arena solo
 * reproduce efectos de acciones que el motor ha registrado.
 */
export function vfxToneFor(element: string, characterId = ''): string {
  if (characterId === 'trafalgar-law') {
    return 'room';
  }
  switch (element) {
    case 'fuego':
      return 'fire';
    case 'rayo':
      return 'thunder';
    case 'hielo':
      return 'ice';
    case 'arena':
      return 'sand';
    case 'oscuridad':
      return 'shadow';
    default:
      return characterId === 'sanji' ? 'fire' : 'physical';
  }
}
