import { BALANCE } from '../config/balance.js';
import { getCharacter } from '../data/catalog.js';
import { getFruit } from '../data/fruits.js';
import type {
  BattleAction,
  BattleState,
  CharacterDefinition,
  FighterState,
  HakiType,
  PublicBattleState,
  Seat,
  SkillDefinition,
} from '../types.js';
import { calculateDamage } from './damage.js';
import { BattleError } from './errors.js';
import { nextRandom, randomBetween } from './random.js';
import {
  applyStatus,
  expireStatuses,
  hasStatus,
  removeStatus,
  tickDamageOverTime,
} from './statuses.js';

export interface PlayerSetup {
  playerId: string;
  characterId: string;
}

export interface LegalAction {
  action: BattleAction;
  name: string;
  energyCost: number;
  enabled: boolean;
  reason?: 'battle_finished' | 'not_your_turn' | 'not_enough_energy';
}

const otherSeat = (seat: Seat): Seat => (seat === 0 ? 1 : 0);

function requireCharacter(characterId: string): CharacterDefinition {
  const character = getCharacter(characterId);
  if (!character) {
    throw new BattleError('UNKNOWN_CHARACTER', `Personaje desconocido: ${characterId}`);
  }
  return character;
}

function characterOf(fighter: FighterState): CharacterDefinition {
  return requireCharacter(fighter.characterId);
}

function hasHaki(character: CharacterDefinition, haki: HakiType): boolean {
  return character.haki.includes(haki);
}

function isLogia(character: CharacterDefinition): boolean {
  return character.fruitId !== null && getFruit(character.fruitId)?.category === 'logia';
}

function isZoan(character: CharacterDefinition): boolean {
  return character.fruitId !== null && getFruit(character.fruitId)?.category === 'zoan';
}

function effectiveSpeed(fighter: FighterState, character: CharacterDefinition): number {
  let speed = character.stats.speed;
  if (hasStatus(fighter, 'paralysis')) {
    speed *= BALANCE.paralysisSpeedFactor;
  }
  if (isZoan(character)) {
    speed *= BALANCE.zoanSpeedFactor;
  }
  return speed;
}

function effectiveAttack(fighter: FighterState, character: CharacterDefinition): number {
  let attack = character.stats.attack;
  if (hasStatus(fighter, 'attack_down')) {
    attack *= BALANCE.statusStatFactor;
  }
  if (hasHaki(character, 'armamento')) {
    attack *= BALANCE.armamentAttackFactor;
  }
  return attack;
}

function effectiveDefense(fighter: FighterState, character: CharacterDefinition): number {
  let defense = character.stats.defense;
  if (hasStatus(fighter, 'defense_down')) {
    defense *= BALANCE.statusStatFactor;
  }
  return defense;
}

function evasionChance(
  defender: FighterState,
  defenderCharacter: CharacterDefinition,
  attacker: FighterState,
  attackerCharacter: CharacterDefinition,
): number {
  const speedDifference =
    effectiveSpeed(defender, defenderCharacter) - effectiveSpeed(attacker, attackerCharacter);
  let chance = Math.min(
    BALANCE.maxEvasionFromSpeed,
    Math.max(0, speedDifference / BALANCE.speedEvasionDivisor),
  );
  if (hasHaki(defenderCharacter, 'observacion')) {
    chance += BALANCE.observationEvasion;
  }
  return chance;
}

function makeFighter(seat: Seat, setup: PlayerSetup): FighterState {
  const character = requireCharacter(setup.characterId);
  return {
    seat,
    playerId: setup.playerId,
    characterId: setup.characterId,
    hp: character.stats.maxHp,
    maxHp: character.stats.maxHp,
    energy: Math.min(BALANCE.startingEnergy, character.maxEnergy),
    maxEnergy: character.maxEnergy,
    statuses: [],
    stunImmuneTurns: 0,
  };
}

function changeEnergy(state: BattleState, seat: Seat, delta: number): void {
  const fighter = state.fighters[seat];
  const before = fighter.energy;
  fighter.energy = Math.min(fighter.maxEnergy, Math.max(0, before + delta));
  const applied = fighter.energy - before;
  if (applied !== 0) {
    state.log.push({ type: 'energy_changed', seat, delta: applied, total: fighter.energy });
  }
}

function finish(state: BattleState, winnerSeat: Seat | null, reason: 'ko' | 'timeout' | 'surrender' | 'disconnect'): void {
  state.status = 'finished';
  state.winnerSeat = winnerSeat;
  state.log.push({ type: 'battle_ended', winnerSeat, reason });
}

function koAndFinish(state: BattleState, loserSeat: Seat): void {
  state.log.push({ type: 'ko', seat: loserSeat });
  finish(state, otherSeat(loserSeat), 'ko');
}

function finishByTimeout(state: BattleState): void {
  const [first, second] = state.fighters;
  const firstRatio = first.hp / first.maxHp;
  const secondRatio = second.hp / second.maxHp;
  let winner: Seat | null = null;
  if (firstRatio > secondRatio) {
    winner = 0;
  } else if (secondRatio > firstRatio) {
    winner = 1;
  }
  finish(state, winner, 'timeout');
}

function endTurn(state: BattleState, seat: Seat): void {
  changeEnergy(state, seat, BALANCE.passiveEnergyRegen);
  expireStatuses(state, seat);
  const fighter = state.fighters[seat];
  if (fighter.stunImmuneTurns > 0) {
    fighter.stunImmuneTurns -= 1;
  }
  if (state.turn >= BALANCE.maxTurns) {
    finishByTimeout(state);
    return;
  }
  state.turn += 1;
  state.activeSeat = otherSeat(seat);
}

/**
 * Inicio de turno: daño periódico y omisión por aturdimiento. Si el combatiente
 * está aturdido pierde el turno y el control pasa al rival.
 */
function startTurn(state: BattleState): void {
  for (let guard = 0; guard < 4 && state.status === 'active'; guard += 1) {
    const seat = state.activeSeat;
    const fighter = state.fighters[seat];
    state.log.push({ type: 'turn_started', seat, turn: state.turn });

    tickDamageOverTime(state, seat);
    if (fighter.hp === 0) {
      koAndFinish(state, seat);
      return;
    }

    if (!hasStatus(fighter, 'stun')) {
      return;
    }
    removeStatus(state, seat, 'stun');
    fighter.stunImmuneTurns = BALANCE.stunImmuneTurns;
    state.log.push({ type: 'status_expired', targetSeat: seat, status: 'stun' });
    state.log.push({ type: 'skipped', seat, reason: 'stunned' });
    endTurn(state, seat);
  }
}

function resolveSkill(character: CharacterDefinition, action: BattleAction): SkillDefinition {
  switch (action.type) {
    case 'basic':
      return character.basicAttack;
    case 'ultimate':
      return character.ultimate;
    case 'skill': {
      const skill = character.skills.find((candidate) => candidate.id === action.skillId);
      if (!skill) {
        throw new BattleError('UNKNOWN_SKILL', `La habilidad ${action.skillId} no pertenece a este personaje.`);
      }
      return skill;
    }
    default:
      throw new BattleError('INVALID_ACTION', 'Acción no válida.');
  }
}

function performAction(state: BattleState, seat: Seat, skill: SkillDefinition): void {
  const attacker = state.fighters[seat];
  const defenderSeat = otherSeat(seat);
  const defender = state.fighters[defenderSeat];
  const attackerCharacter = characterOf(attacker);
  const defenderCharacter = characterOf(defender);

  if (skill.energyCost > 0) {
    changeEnergy(state, seat, -skill.energyCost);
  }
  state.log.push({ type: 'action_used', seat, actionId: skill.id, actionName: skill.name });

  if (hasStatus(attacker, 'paralysis') && nextRandom(state) < BALANCE.paralysisFailChance) {
    state.log.push({ type: 'skipped', seat, reason: 'paralyzed' });
    return;
  }

  if (skill.kind === 'basico') {
    changeEnergy(state, seat, BALANCE.basicAttackEnergyGain);
  }

  if (nextRandom(state) * 100 >= skill.accuracy) {
    state.log.push({ type: 'missed', seat, targetSeat: defenderSeat });
    return;
  }

  if (nextRandom(state) < evasionChance(defender, defenderCharacter, attacker, attackerCharacter)) {
    state.log.push({ type: 'dodged', seat: defenderSeat, targetSeat: seat });
    return;
  }

  const roll = randomBetween(state, BALANCE.damageRandomMin, BALANCE.damageRandomMax);
  const { damage, multiplier } = calculateDamage({
    power: skill.power,
    attack: effectiveAttack(attacker, attackerCharacter),
    defense: effectiveDefense(defender, defenderCharacter),
    attackElement: skill.element,
    defenderAffinity: defenderCharacter.affinity,
    defenderWeaknesses: defenderCharacter.weaknesses,
    defenderResistances: defenderCharacter.resistances,
    defenderIsLogia: isLogia(defenderCharacter),
    attackerHasArmament: hasHaki(attackerCharacter, 'armamento'),
    roll,
  });

  defender.hp = Math.max(0, defender.hp - damage);
  state.log.push({ type: 'hit', seat, targetSeat: defenderSeat, damage, element: skill.element, multiplier });

  if (defender.hp > 0) {
    for (const effect of skill.effects) {
      if (nextRandom(state) * 100 < effect.chance) {
        applyStatus(state, defenderSeat, effect.status);
      }
    }
    if (
      skill.kind !== 'basico' &&
      hasHaki(attackerCharacter, 'conquistador') &&
      !hasHaki(defenderCharacter, 'conquistador') &&
      nextRandom(state) < BALANCE.conquerorStunChance
    ) {
      applyStatus(state, defenderSeat, 'stun');
    }
  } else {
    koAndFinish(state, defenderSeat);
  }
}

/** Crea una batalla 1 contra 1. El primer turno se decide con la semilla. */
export function createBattle(players: readonly [PlayerSetup, PlayerSetup], seed: number): BattleState {
  if (players[0].playerId === players[1].playerId) {
    throw new BattleError('INVALID_PLAYERS', 'Los dos jugadores deben ser distintos.');
  }
  const state: BattleState = {
    turn: 1,
    activeSeat: 0,
    fighters: [makeFighter(0, players[0]), makeFighter(1, players[1])],
    status: 'active',
    winnerSeat: null,
    log: [],
    rngState: seed | 0,
  };
  const firstSeat: Seat = nextRandom(state) < 0.5 ? 0 : 1;
  state.activeSeat = firstSeat;
  state.log.push({ type: 'battle_started', firstSeat });
  startTurn(state);
  return state;
}

/** Solo necesita la parte pública del estado; sirve para BattleState y PublicBattleState. */
export function getLegalActions(
  state: Pick<BattleState, 'status' | 'activeSeat' | 'fighters'>,
  seat: Seat,
): LegalAction[] {
  const fighter = state.fighters[seat];
  const character = characterOf(fighter);
  const candidates: { action: BattleAction; name: string; energyCost: number }[] = [
    { action: { type: 'basic' }, name: character.basicAttack.name, energyCost: character.basicAttack.energyCost },
    ...character.skills.map((skill) => ({
      action: { type: 'skill' as const, skillId: skill.id },
      name: skill.name,
      energyCost: skill.energyCost,
    })),
    { action: { type: 'ultimate' }, name: character.ultimate.name, energyCost: character.ultimate.energyCost },
  ];

  return candidates.map((candidate) => {
    let reason: LegalAction['reason'];
    if (state.status !== 'active') {
      reason = 'battle_finished';
    } else if (seat !== state.activeSeat) {
      reason = 'not_your_turn';
    } else if (fighter.energy < candidate.energyCost) {
      reason = 'not_enough_energy';
    }
    return {
      action: candidate.action,
      name: candidate.name,
      energyCost: candidate.energyCost,
      enabled: reason === undefined,
      reason,
    };
  });
}

/** Aplica una acción y devuelve un nuevo estado. El estado original no se modifica. */
export function applyAction(current: BattleState, seat: Seat, action: BattleAction): BattleState {
  if (current.status !== 'active') {
    throw new BattleError('BATTLE_FINISHED', 'La batalla ya ha terminado.');
  }
  if (seat !== current.activeSeat) {
    throw new BattleError('NOT_YOUR_TURN', 'No es tu turno.');
  }

  const state = structuredClone(current);
  const skill = resolveSkill(characterOf(state.fighters[seat]), action);
  if (state.fighters[seat].energy < skill.energyCost) {
    throw new BattleError('NOT_ENOUGH_ENERGY', `Energía insuficiente para ${skill.name}.`);
  }

  performAction(state, seat, skill);
  if (state.status === 'active') {
    endTurn(state, seat);
  }
  if (state.status === 'active') {
    startTurn(state);
  }
  return state;
}

/** Abandono o desconexión: el rival gana la batalla. */
export function forfeit(current: BattleState, seat: Seat, reason: 'surrender' | 'disconnect'): BattleState {
  if (current.status !== 'active') {
    throw new BattleError('BATTLE_FINISHED', 'La batalla ya ha terminado.');
  }
  const state = structuredClone(current);
  finish(state, otherSeat(seat), reason);
  return state;
}

/** Estado enviable a los clientes: se omite la semilla del generador. */
export function toPublicState(state: BattleState): PublicBattleState {
  const { rngState, ...publicState } = state;
  void rngState;
  return structuredClone(publicState);
}
