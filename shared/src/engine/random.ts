/**
 * Generador pseudoaleatorio determinista (mulberry32). El estado vive en la
 * batalla, así que con la misma semilla y las mismas acciones el resultado
 * siempre es idéntico.
 */
export interface RandomSource {
  rngState: number;
}

export function nextRandom(source: RandomSource): number {
  let t = (source.rngState = (source.rngState + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function randomBetween(source: RandomSource, min: number, max: number): number {
  return min + (max - min) * nextRandom(source);
}
