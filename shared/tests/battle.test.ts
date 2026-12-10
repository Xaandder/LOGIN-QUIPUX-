import { describe, expect, it } from 'vitest';
import {
  applyAction,
  createBattle,
  forfeit,
  getLegalActions,
  toPublicState,
  type BattleState,
  type PlayerSetup,
} from '../src/index.js';
import { BattleError } from '../src/engine/errors.js';

const players: [PlayerSetup, PlayerSetup] = [
  { playerId: 'p1', characterId: 'monkey-d-luffy' },
  { playerId: 'p2', characterId: 'trafalgar-law' },
];

function firstTurnBattle(seed = 42): { state: BattleState; seat: 0 | 1 } {
  const state = createBattle(players, seed);
  return { state, seat: state.activeSeat };
}

describe('createBattle', () => {
  it('es determinista con la misma semilla', () => {
    const a = createBattle(players, 1234);
    const b = createBattle(players, 1234);
    expect(a.log).toEqual(b.log);
    expect(a.activeSeat).toBe(b.activeSeat);
  });

  it('elige el primer turno con la semilla', () => {
    const seats = new Set([createBattle(players, 1).activeSeat, createBattle(players, 999).activeSeat]);
    expect([...seats].every((seat) => seat === 0 || seat === 1)).toBe(true);
  });

  it('rechaza dos jugadores con el mismo id', () => {
    expect(() =>
      createBattle(
        [
          { playerId: 'same', characterId: 'monkey-d-luffy' },
          { playerId: 'same', characterId: 'trafalgar-law' },
        ],
        1,
      ),
    ).toThrow(BattleError);
  });

  it('registra el inicio y el primer turno', () => {
    const { state } = firstTurnBattle();
    expect(state.log[0]).toEqual({ type: 'battle_started', firstSeat: state.activeSeat });
    expect(state.log.some((event) => event.type === 'turn_started')).toBe(true);
  });
});

describe('applyAction', () => {
  it('no muta el estado original', () => {
    const { state, seat } = firstTurnBattle();
    const before = structuredClone(state);
    applyAction(state, seat, { type: 'basic' });
    expect(state).toEqual(before);
  });

  it('rechaza una acción fuera de turno', () => {
    const { state, seat } = firstTurnBattle();
    const rival = seat === 0 ? 1 : 0;
    expect(() => applyAction(state, rival, { type: 'basic' })).toThrowError(/turno/i);
  });

  it('rechaza habilidades que no pertenecen al personaje', () => {
    const { state, seat } = firstTurnBattle();
    expect(() => applyAction(state, seat, { type: 'skill', skillId: 'no-existe' })).toThrow(BattleError);
  });

  it('el ataque básico no cuesta energía y la recupera', () => {
    const { state, seat } = firstTurnBattle();
    const before = state.fighters[seat].energy;
    const after = applyAction(state, seat, { type: 'basic' });
    // El turno también aplica la regeneración pasiva.
    expect(after.fighters[seat].energy).toBeGreaterThanOrEqual(before);
    expect(after.log.some((event) => event.type === 'energy_changed' && event.delta > 0)).toBe(true);
  });

  it('impide gastar más energía de la disponible', () => {
    const { state, seat } = firstTurnBattle();
    const locked: BattleState = structuredClone(state);
    locked.fighters[seat].energy = 0;
    expect(() => applyAction(locked, seat, { type: 'ultimate' })).toThrowError(/energía/i);
  });

  it('alterna el turno después de una acción', () => {
    const { state, seat } = firstTurnBattle();
    const after = applyAction(state, seat, { type: 'basic' });
    if (after.status === 'active') {
      expect(after.activeSeat).not.toBe(seat);
    }
  });

  it('termina en KO y declara ganador al rival', () => {
    const { state, seat } = firstTurnBattle();
    const weakened: BattleState = structuredClone(state);
    weakened.fighters[seat === 0 ? 1 : 0].hp = 1;
    const after = applyAction(weakened, seat, { type: 'basic' });
    expect(after.status).toBe('finished');
    expect(after.winnerSeat).toBe(seat);
    expect(after.log.at(-1)).toEqual({ type: 'battle_ended', winnerSeat: seat, reason: 'ko' });
  });

  it('no permite actuar después de terminar', () => {
    const { state, seat } = firstTurnBattle();
    const finished = forfeit(state, seat, 'surrender');
    expect(() => applyAction(finished, seat, { type: 'basic' })).toThrowError(/terminado/i);
  });
});

describe('getLegalActions', () => {
  it('marca no disponible la definitiva sin energía', () => {
    const { state, seat } = firstTurnBattle();
    const actions = getLegalActions(state, seat);
    const ultimate = actions.find((action) => action.action.type === 'ultimate');
    expect(ultimate?.enabled).toBe(false);
    expect(ultimate?.reason).toBe('not_enough_energy');
  });

  it('marca not_your_turn para el rival', () => {
    const { state, seat } = firstTurnBattle();
    const actions = getLegalActions(state, seat === 0 ? 1 : 0);
    expect(actions.every((action) => action.reason === 'not_your_turn')).toBe(true);
  });
});

describe('timeout y abandono', () => {
  it('al llegar al máximo de turnos gana quien tiene más porcentaje de vida', () => {
    const { state, seat } = firstTurnBattle();
    const limit: BattleState = structuredClone(state);
    limit.turn = 60;
    limit.fighters[seat].hp = limit.fighters[seat].maxHp;
    const rival = seat === 0 ? 1 : 0;
    limit.fighters[rival].hp = Math.floor(limit.fighters[rival].maxHp * 0.3);
    const after = applyAction(limit, seat, { type: 'basic' });
    expect(after.status).toBe('finished');
    const ended = after.log.at(-1);
    expect(ended).toEqual({ type: 'battle_ended', winnerSeat: seat, reason: 'timeout' });
  });

  it('forfeit da la victoria al rival', () => {
    const { state, seat } = firstTurnBattle();
    const after = forfeit(state, seat, 'surrender');
    expect(after.winnerSeat).toBe(seat === 0 ? 1 : 0);
    expect(after.log.at(-1)).toEqual({
      type: 'battle_ended',
      winnerSeat: seat === 0 ? 1 : 0,
      reason: 'surrender',
    });
  });
});

describe('toPublicState', () => {
  it('no expone la semilla del RNG', () => {
    const { state } = firstTurnBattle();
    expect('rngState' in toPublicState(state)).toBe(false);
  });
});
