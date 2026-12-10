export const ELEMENTS = ['fisico', 'fuego', 'hielo', 'rayo', 'arena', 'oscuridad'] as const;

export type Element = (typeof ELEMENTS)[number];

/**
 * Ciclo de ventajas: cada elemento de la clave es fuerte contra el valor.
 * fuego > hielo > arena > rayo > fuego. "fisico" y "oscuridad" son neutrales.
 */
export const ELEMENT_STRENGTHS: Readonly<Partial<Record<Element, Element>>> = {
  fuego: 'hielo',
  hielo: 'arena',
  arena: 'rayo',
  rayo: 'fuego',
};

export const SUPER_EFFECTIVE_MULTIPLIER = 1.5;
export const NOT_VERY_EFFECTIVE_MULTIPLIER = 0.75;
export const WEAKNESS_MULTIPLIER = 1.25;
export const RESISTANCE_MULTIPLIER = 0.8;

export function elementChartMultiplier(attack: Element, defense: Element): number {
  if (ELEMENT_STRENGTHS[attack] === defense) {
    return SUPER_EFFECTIVE_MULTIPLIER;
  }
  if (ELEMENT_STRENGTHS[defense] === attack) {
    return NOT_VERY_EFFECTIVE_MULTIPLIER;
  }
  return 1;
}
