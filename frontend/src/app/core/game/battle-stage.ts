export const STAGE_IDS = [
  'isla',
  'marineford',
  'dressrosa',
  'wano',
  'gyojin',
  'baratie',
  'arena',
  'cielo',
] as const;

export type StageId = (typeof STAGE_IDS)[number];

export const STAGE_LABELS: Readonly<Record<StageId, string>> = {
  isla: 'Isla tropical',
  marineford: 'Marineford',
  dressrosa: 'Dressrosa',
  wano: 'Wano',
  gyojin: 'Isla Gyojin',
  baratie: 'Baratie',
  arena: 'Desierto de Arabasta',
  cielo: 'Cielo de Skypiea',
};

/** Elige un escenario de forma determinista a partir de una clave (id de batalla o código de sala). */
export function pickStage(key: string): StageId {
  let hash = 0;
  for (const char of key) {
    hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
  }
  return STAGE_IDS[hash % STAGE_IDS.length];
}

export function stageImage(stage: StageId): string {
  return `assets/backgrounds/${stage}.svg`;
}
