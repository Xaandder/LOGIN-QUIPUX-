import {
  getLegalActions,
  toPublicState,
  type BattleErrorCode,
  type BattleSnapshot,
  type BattleState,
  type GameErrorCode,
  type Seat,
} from '@obp/shared';
import type { BattleSession, FinishReason } from './types.js';

export function createBattleSession(state: BattleState, matchId: string, online: boolean): BattleSession {
  return { matchId, state, online, persistence: Promise.resolve(), persistenceBroken: false };
}

/**
 * Snapshot para un asiento. Usa toPublicState (sin semilla) y solo incluye las
 * acciones legales de ese asiento: nunca información del rival que no deba ver.
 */
export function battleSnapshot(state: BattleState, seat: Seat): BattleSnapshot {
  return {
    battle: toPublicState(state),
    mySeat: seat,
    yourTurn: state.status === 'active' && state.activeSeat === seat,
    legalActions: getLegalActions(state, seat),
  };
}

export function finishReasonOf(state: BattleState): FinishReason {
  for (let index = state.log.length - 1; index >= 0; index -= 1) {
    const event = state.log[index];
    if (event.type === 'battle_ended') {
      return event.reason;
    }
  }
  return 'surrender';
}

/** Traduce errores del motor a códigos de protocolo. Los mensajes del motor no se reenvían. */
export function mapBattleError(code: BattleErrorCode): GameErrorCode {
  switch (code) {
    case 'NOT_YOUR_TURN':
      return 'NOT_YOUR_TURN';
    case 'NOT_ENOUGH_ENERGY':
      return 'NOT_ENOUGH_ENERGY';
    case 'BATTLE_FINISHED':
      return 'BATTLE_NOT_ACTIVE';
    case 'UNKNOWN_SKILL':
    case 'INVALID_ACTION':
      return 'INVALID_ACTION';
    default:
      return 'INTERNAL_ERROR';
  }
}
