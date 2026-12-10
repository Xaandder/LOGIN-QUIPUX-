import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance.js';
import { calculateDamage, type DamageInput } from '../src/engine/damage.js';

function input(overrides: Partial<DamageInput> = {}): DamageInput {
  return {
    power: 40,
    attack: 100,
    defense: 100,
    attackElement: 'fisico',
    defenderAffinity: 'fisico',
    defenderWeaknesses: [],
    defenderResistances: [],
    defenderIsLogia: false,
    attackerHasArmament: false,
    roll: 1,
    ...overrides,
  };
}

describe('calculateDamage', () => {
  it('aplica la fórmula base con roll 1', () => {
    const result = calculateDamage(input());
    const raw = (40 * 100) / (100 + BALANCE.defenseConstant);
    expect(result.damage).toBe(Math.floor(raw));
    expect(result.multiplier).toBe(1);
  });

  it('siempre inflige al menos 1 de daño cuando impacta', () => {
    const result = calculateDamage(input({ power: 1, attack: 1, defense: 99_999 }));
    expect(result.damage).toBe(1);
  });

  it('aplica la ventaja elemental fuego > hielo', () => {
    const normal = calculateDamage(input({ attackElement: 'fisico' }));
    const strong = calculateDamage(input({ attackElement: 'fuego', defenderAffinity: 'hielo' }));
    expect(strong.multiplier).toBe(1.5);
    expect(strong.damage).toBeGreaterThan(normal.damage);
  });

  it('aplica desventaja elemental', () => {
    const result = calculateDamage(input({ attackElement: 'rayo', defenderAffinity: 'arena' }));
    expect(result.multiplier).toBe(0.75);
  });

  it('acumula debilidad y resistencia del personaje', () => {
    const result = calculateDamage(
      input({ attackElement: 'fuego', defenderAffinity: 'hielo', defenderWeaknesses: ['fuego'], defenderResistances: ['fisico'] }),
    );
    expect(result.multiplier).toBeCloseTo(1.5 * 1.25);
  });

  it('reduce a la mitad el daño físico contra un Logia sin Armamento', () => {
    const result = calculateDamage(input({ defenderIsLogia: true }));
    expect(result.multiplier).toBe(0.5);
  });

  it('el Armamento del atacante anula la reducción Logia', () => {
    const result = calculateDamage(input({ defenderIsLogia: true, attackerHasArmament: true }));
    expect(result.multiplier).toBe(1);
  });

  it('la defensa reduce el daño de forma monótona', () => {
    const low = calculateDamage(input({ defense: 20 }));
    const high = calculateDamage(input({ defense: 500 }));
    expect(low.damage).toBeGreaterThan(high.damage);
  });
});
