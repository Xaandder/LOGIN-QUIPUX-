import { BALANCE } from '../config/balance.js';
import { DAMAGE_OVER_TIME, STATUSES, type StatusId } from '../config/statuses.js';
import type { BattleState, FighterState, Seat } from '../types.js';

export function hasStatus(fighter: FighterState, id: StatusId): boolean {
  return fighter.statuses.some((status) => status.id === id);
}

export function applyStatus(state: BattleState, targetSeat: Seat, id: StatusId): void {
  const target = state.fighters[targetSeat];
  const duration = STATUSES[id].durationTurns;
  const existing = target.statuses.find((status) => status.id === id);

  if (id === 'stun' && existing) {
    state.log.push({ type: 'status_blocked', targetSeat, status: id, reason: 'already_stunned' });
    return;
  }
  if (existing) {
    existing.remainingTurns = Math.max(existing.remainingTurns, duration);
    state.log.push({ type: 'status_applied', targetSeat, status: id });
    return;
  }
  if (id === 'stun' && target.stunImmuneTurns > 0) {
    state.log.push({ type: 'status_blocked', targetSeat, status: id, reason: 'immunity' });
    return;
  }
  if (target.statuses.length >= BALANCE.maxActiveStatuses) {
    state.log.push({ type: 'status_blocked', targetSeat, status: id, reason: 'max_statuses' });
    return;
  }

  target.statuses.push({ id, remainingTurns: duration });
  state.log.push({ type: 'status_applied', targetSeat, status: id });
}

export function removeStatus(state: BattleState, seat: Seat, id: StatusId): void {
  const fighter = state.fighters[seat];
  fighter.statuses = fighter.statuses.filter((status) => status.id !== id);
}

/** Aplica el daño periódico (quemadura y envenenamiento) al inicio del turno. */
export function tickDamageOverTime(state: BattleState, seat: Seat): void {
  const fighter = state.fighters[seat];
  for (const status of fighter.statuses) {
    const fraction = DAMAGE_OVER_TIME[status.id];
    if (fraction === undefined || fighter.hp === 0) {
      continue;
    }
    const damage = Math.max(1, Math.floor(fighter.maxHp * fraction));
    fighter.hp = Math.max(0, fighter.hp - damage);
    state.log.push({ type: 'status_tick', seat, status: status.id, damage });
  }
}

/** Reduce la duración de los estados del combatiente que termina su turno. */
export function expireStatuses(state: BattleState, seat: Seat): void {
  const fighter = state.fighters[seat];
  for (const status of fighter.statuses) {
    status.remainingTurns -= 1;
  }
  const expired = fighter.statuses.filter((status) => status.remainingTurns <= 0);
  fighter.statuses = fighter.statuses.filter((status) => status.remainingTurns > 0);
  for (const status of expired) {
    state.log.push({ type: 'status_expired', targetSeat: seat, status: status.id });
  }
}
