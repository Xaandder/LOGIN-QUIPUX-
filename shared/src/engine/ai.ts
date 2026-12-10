import { BALANCE } from '../config/balance.js';
import { getCharacter } from '../data/catalog.js';
import { getFruit } from '../data/fruits.js';
import type {
  BattleAction,
  BattleState,
  CharacterDefinition,
  FighterState,
  Seat,
  SkillDefinition,
} from '../types.js';
import { calculateDamage } from './damage.js';
import { getLegalActions } from './battle.js';

/** Dificultad de la CPU. Solo cambia la forma de decidir, nunca las estadísticas ni el daño. */
export type CpuDifficulty = 'easy' | 'normal' | 'hard';

export interface CpuOptions {
  difficulty: CpuDifficulty;
  /** Fuente de aleatoriedad. Las pruebas deben inyectar una función determinista. */
  random?: () => number;
}

/** Vista mínima del estado que necesita la IA; sirve tanto para BattleState como para el estado público. */
type BattleView = Pick<BattleState, 'status' | 'activeSeat' | 'fighters'>;

interface Candidate {
  action: BattleAction;
  skill: SkillDefinition;
  damage: number;
  lethal: boolean;
  statusValue: number;
}

const STATUS_VALUE: Readonly<Record<string, number>> = {
  stun: 26,
  paralysis: 15,
  burn: 9,
  poison: 8,
  attack_down: 7,
  defense_down: 8,
};

const otherSeat = (seat: Seat): Seat => (seat === 0 ? 1 : 0);

function hasStatus(fighter: FighterState, statusId: string): boolean {
  return fighter.statuses.some((status) => status.id === statusId);
}

function isLogia(character: CharacterDefinition): boolean {
  return character.fruitId !== null && getFruit(character.fruitId)?.category === 'logia';
}

function estimateDamage(
  attacker: FighterState,
  attackerCharacter: CharacterDefinition,
  defender: FighterState,
  defenderCharacter: CharacterDefinition,
  skill: SkillDefinition,
): number {
  let attack = attackerCharacter.stats.attack;
  if (hasStatus(attacker, 'attack_down')) {
    attack *= BALANCE.statusStatFactor;
  }
  if (attackerCharacter.haki.includes('armamento')) {
    attack *= BALANCE.armamentAttackFactor;
  }

  let defense = defenderCharacter.stats.defense;
  if (hasStatus(defender, 'defense_down')) {
    defense *= BALANCE.statusStatFactor;
  }

  const result = calculateDamage({
    power: skill.power,
    attack,
    defense,
    attackElement: skill.element,
    defenderAffinity: defenderCharacter.affinity,
    defenderWeaknesses: defenderCharacter.weaknesses,
    defenderResistances: defenderCharacter.resistances,
    defenderIsLogia: isLogia(defenderCharacter),
    attackerHasArmament: attackerCharacter.haki.includes('armamento'),
    roll: 1,
  });
  return result.damage;
}

function statusValueOf(skill: SkillDefinition): number {
  let value = 0;
  for (const effect of skill.effects) {
    value += (STATUS_VALUE[effect.status] ?? 4) * (effect.chance / 100);
  }
  return value;
}

function skillOf(character: CharacterDefinition, action: BattleAction): SkillDefinition | null {
  switch (action.type) {
    case 'basic':
      return character.basicAttack;
    case 'ultimate':
      return character.ultimate;
    case 'skill':
      return character.skills.find((skill) => skill.id === action.skillId) ?? null;
    default:
      return null;
  }
}

/**
 * Elige una acción para la CPU usando el mismo estado y las mismas reglas que el motor.
 * Devuelve null si no es su turno o la batalla ha terminado. La IA nunca inventa acciones:
 * solo elige entre las que `getLegalActions` marca como disponibles.
 */
export function chooseCpuAction(
  state: BattleView,
  seat: Seat,
  options: CpuOptions = { difficulty: 'normal' },
): BattleAction | null {
  if (state.status !== 'active' || state.activeSeat !== seat) {
    return null;
  }
  const random = options.random ?? Math.random;
  const attacker = state.fighters[seat];
  const defender = state.fighters[otherSeat(seat)];
  const attackerCharacter = getCharacter(attacker.characterId);
  const defenderCharacter = getCharacter(defender.characterId);
  if (!attackerCharacter || !defenderCharacter) {
    return null;
  }

  const candidates: Candidate[] = [];
  for (const legal of getLegalActions(state, seat)) {
    if (!legal.enabled) {
      continue;
    }
    const skill = skillOf(attackerCharacter, legal.action);
    if (!skill) {
      continue;
    }
    const damage = estimateDamage(attacker, attackerCharacter, defender, defenderCharacter, skill);
    candidates.push({
      action: legal.action,
      skill,
      damage,
      lethal: damage >= defender.hp,
      statusValue: statusValueOf(skill),
    });
  }

  if (candidates.length === 0) {
    return null;
  }

  // Reglas comunes: rematar siempre que sea posible con la acción más barata.
  const finishers = candidates.filter((candidate) => candidate.lethal);
  if (finishers.length > 0) {
    finishers.sort(
      (left, right) =>
        left.skill.energyCost - right.skill.energyCost || left.skill.power - right.skill.power,
    );
    return finishers[0]!.action;
  }

  const basic = candidates.find((candidate) => candidate.skill.kind === 'basico');
  const specials = candidates.filter((candidate) => candidate.skill.kind === 'especial');
  const ultimates = candidates.filter((candidate) => candidate.skill.kind === 'definitiva');

  switch (options.difficulty) {
    case 'easy':
      return easyChoice(candidates, basic, specials, ultimates, attacker, random);
    case 'hard':
      return bestChoice(candidates, attacker, defender, true);
    case 'normal':
    default:
      // La CPU normal usa una buena acción casi siempre, pero no de forma perfecta.
      if (random() < 0.2) {
        return pickRandom(candidates, random).action;
      }
      return bestChoice(candidates, attacker, defender, false);
  }
}

function easyChoice(
  candidates: Candidate[],
  basic: Candidate | undefined,
  specials: Candidate[],
  ultimates: Candidate[],
  attacker: FighterState,
  random: () => number,
): BattleAction {
  // La CPU fácil prioriza el ataque básico y solo gasta energía de vez en cuando.
  if (basic && random() < 0.55) {
    return basic.action;
  }
  if (ultimates.length > 0 && attacker.energy >= attacker.maxEnergy && random() < 0.35) {
    return ultimates[0]!.action;
  }
  if (specials.length > 0 && random() < 0.6) {
    return specials[Math.floor(random() * specials.length)]!.action;
  }
  return (basic ?? candidates[Math.floor(random() * candidates.length)]!).action;
}

function bestChoice(
  candidates: Candidate[],
  attacker: FighterState,
  defender: FighterState,
  hard: boolean,
): BattleAction {
  const hpRatio = attacker.hp / attacker.maxHp;
  const rivalRatio = defender.hp / defender.maxHp;
  let best = candidates[0]!;
  let bestScore = Number.NEGATIVE_INFINITY;

  for (const candidate of candidates) {
    const cost = candidate.skill.energyCost;
    const efficiency = candidate.damage / Math.max(1, cost + (candidate.skill.kind === 'basico' ? 6 : 0));
    const accuracy = candidate.skill.accuracy / 100;

    // Valor esperado del daño y de los estados, corregido por precisión.
    let score = (candidate.damage + candidate.statusValue) * accuracy;

    // Espaciar la definitiva: no se gasta energía máxima si el básico ya resuelve.
    if (candidate.skill.kind === 'definitiva') {
      score *= hard ? 1.15 : 0.9;
      if (!hard && rivalRatio > 0.5 && attacker.energy < attacker.maxEnergy) {
        score *= 0.65;
      }
    }

    // Energía: castigar gastar cuando el básico es competitivo o la vida va justa.
    if (cost > 0) {
      score += efficiency * (hard ? 3 : 1.5);
      const reserve = hard ? 24 : 12;
      if (attacker.energy - cost < reserve && hpRatio < 0.35) {
        score *= 0.75;
      }
    } else {
      // El básico regenera energía: vale más cuando el combate se alarga.
      score += hard ? 6 : 3;
    }

    // Estados de control valen más si el rival está sano y la CPU va por detrás.
    if (candidate.statusValue > 0 && rivalRatio > hpRatio) {
      score += candidate.statusValue * (hard ? 0.4 : 0.2);
    }

    if (score > bestScore) {
      bestScore = score;
      best = candidate;
    }
  }

  return best.action;
}

function pickRandom(candidates: readonly Candidate[], random: () => number): Candidate {
  return candidates[Math.floor(random() * candidates.length)] ?? candidates[0]!;
}
