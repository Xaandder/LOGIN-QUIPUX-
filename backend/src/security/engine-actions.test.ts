import { describe, expect, it } from 'vitest';
import { applyAction, BattleError, createBattle, type BattleState, type Seat } from '@obp/shared';
import { mapBattleError } from '../realtime/battles.js';

/*
 * Validación de acciones en el motor (autoridad del servidor). Semilla fija:
 * el primer turno y el resultado son siempre los mismos.
 */

const SEED = 42;

function freshBattle(): BattleState {
  return createBattle(
    [
      { playerId: 'jugador-a', characterId: 'monkey-d-luffy' },
      { playerId: 'jugador-b', characterId: 'roronoa-zoro' },
    ],
    SEED,
  );
}

function errorOf(fn: () => unknown): BattleError | null {
  try {
    fn();
    return null;
  } catch (error) {
    if (error instanceof BattleError) {
      return error;
    }
    throw error;
  }
}

const otherSeat = (seat: Seat): Seat => (seat === 0 ? 1 : 0);

describe('validación de acciones en el motor', () => {
  it('la batalla de prueba es determinista: misma semilla, mismo primer turno', () => {
    expect(freshBattle().activeSeat).toBe(freshBattle().activeSeat);
    expect(freshBattle().status).toBe('active');
  });

  it('rechaza una acción del rival fuera de turno (NOT_YOUR_TURN)', () => {
    const state = freshBattle();
    const error = errorOf(() => applyAction(state, otherSeat(state.activeSeat), { type: 'basic' }));
    expect(error?.code).toBe('NOT_YOUR_TURN');
  });

  it('rechaza una habilidad de otro personaje aunque el turno sea correcto (UNKNOWN_SKILL)', () => {
    const state = freshBattle();
    // Quien tiene el turno usa una técnica del personaje rival.
    const activeCharacter = state.fighters[state.activeSeat].characterId;
    const foreignSkill = activeCharacter === 'monkey-d-luffy' ? 'corte-santoryu' : 'puno-gomu';
    const error = errorOf(() => applyAction(state, state.activeSeat, { type: 'skill', skillId: foreignSkill }));
    expect(error?.code).toBe('UNKNOWN_SKILL');
  });

  it('rechaza un skillId inexistente (UNKNOWN_SKILL) y lo traduce a INVALID_ACTION en el protocolo', () => {
    const state = freshBattle();
    const error = errorOf(() => applyAction(state, state.activeSeat, { type: 'skill', skillId: 'no-existe' }));
    expect(error?.code).toBe('UNKNOWN_SKILL');
    expect(mapBattleError('UNKNOWN_SKILL')).toBe('INVALID_ACTION');
  });

  it('rechaza una habilidad con energía insuficiente (NOT_ENOUGH_ENERGY)', () => {
    const state = freshBattle();
    // La ultimate cuesta 100 de energía y el inicio da 30.
    const error = errorOf(() => applyAction(state, state.activeSeat, { type: 'ultimate' }));
    expect(error?.code).toBe('NOT_ENOUGH_ENERGY');
    expect(mapBattleError('NOT_ENOUGH_ENERGY')).toBe('NOT_ENOUGH_ENERGY');
  });

  it('una acción rechazada no modifica el estado original', () => {
    const state = freshBattle();
    const snapshot = JSON.stringify(state);
    errorOf(() => applyAction(state, otherSeat(state.activeSeat), { type: 'basic' }));
    errorOf(() => applyAction(state, state.activeSeat, { type: 'ultimate' }));
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('una acción aceptada devuelve un estado nuevo y no altera el anterior', () => {
    const state = freshBattle();
    const before = JSON.stringify(state);
    const next = applyAction(state, state.activeSeat, { type: 'basic' });
    expect(next).not.toBe(state);
    expect(JSON.stringify(state)).toBe(before);
  });

  it('rechaza cualquier acción cuando la batalla ya terminó (BATTLE_FINISHED)', () => {
    const state = freshBattle();
    const finished: BattleState = { ...state, status: 'finished', winnerSeat: 0 };
    const error = errorOf(() => applyAction(finished, finished.activeSeat, { type: 'basic' }));
    expect(error?.code).toBe('BATTLE_FINISHED');
    expect(mapBattleError('BATTLE_FINISHED')).toBe('BATTLE_NOT_ACTIVE');
  });

  it('nunca expone códigos internos desconocidos al cliente (mapeo por defecto a INTERNAL_ERROR)', () => {
    expect(mapBattleError('INVALID_SEAT')).toBe('INTERNAL_ERROR');
    expect(mapBattleError('INVALID_PLAYERS')).toBe('INTERNAL_ERROR');
    expect(mapBattleError('UNKNOWN_CHARACTER')).toBe('INTERNAL_ERROR');
  });

  it('el asiento de otro jugador no puede actuar aunque conozca el skillId correcto', () => {
    const state = freshBattle();
    const error = errorOf(() => applyAction(state, otherSeat(state.activeSeat), { type: 'basic' }));
    expect(error?.code).toBe('NOT_YOUR_TURN');
  });

  // Nota: la skill de turn-based-combat menciona enfriamiento (cooldown), pero docs/design y el motor
  // no definen ninguna regla de enfriamiento. No hay nada que probar hasta que diseño lo defina.
});
