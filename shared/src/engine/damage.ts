import { BALANCE } from '../config/balance.js';
import {
  RESISTANCE_MULTIPLIER,
  WEAKNESS_MULTIPLIER,
  elementChartMultiplier,
  type Element,
} from '../config/elements.js';

export interface DamageInput {
  power: number;
  attack: number;
  defense: number;
  attackElement: Element;
  defenderAffinity: Element;
  defenderWeaknesses: readonly Element[];
  defenderResistances: readonly Element[];
  defenderIsLogia: boolean;
  attackerHasArmament: boolean;
  roll: number;
}

export interface DamageResult {
  damage: number;
  multiplier: number;
}

/**
 * Daño = poder × ataque / (defensa + constante) × multiplicadores × aleatorio.
 * Un ataque que impacta siempre inflige al menos 1 de daño.
 */
export function calculateDamage(input: DamageInput): DamageResult {
  let multiplier = elementChartMultiplier(input.attackElement, input.defenderAffinity);

  if (input.defenderWeaknesses.includes(input.attackElement)) {
    multiplier *= WEAKNESS_MULTIPLIER;
  }
  if (input.defenderResistances.includes(input.attackElement)) {
    multiplier *= RESISTANCE_MULTIPLIER;
  }
  if (input.defenderIsLogia && input.attackElement === 'fisico' && !input.attackerHasArmament) {
    multiplier *= BALANCE.logiaPhysicalFactor;
  }

  const raw = (input.power * input.attack) / (input.defense + BALANCE.defenseConstant);
  const damage = Math.max(1, Math.floor(raw * multiplier * input.roll));

  return { damage, multiplier };
}
