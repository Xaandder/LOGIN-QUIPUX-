import { describe, expect, it } from 'vitest';
import {
  applyAction,
  chooseCpuAction,
  createBattle,
  getLegalActions,
  type BattleState,
  type CpuDifficulty,
  type PlayerSetup,
} from '../src/index.js';

const PLAYERS: readonly [PlayerSetup, PlayerSetup] = [
  { playerId: 'cpu-a', characterId: 'monkey-d-luffy' },
  { playerId: 'cpu-b', characterId: 'enel' },
];

function battle(seed = 4242): BattleState {
  return createBattle(PLAYERS, seed);
}

function isEnabled(state: BattleState, seat: 0 | 1, action: ReturnType<typeof chooseCpuAction>): boolean {
  return getLegalActions(state, seat).some(
    (entry) => entry.enabled && JSON.stringify(entry.action) === JSON.stringify(action),
  );
}

describe('CPU AI', () => {
  it('no decide si la batalla terminó o no es su turno', () => {
    const state = battle();
    const waiting = state.activeSeat === 0 ? 1 : 0;
    expect(chooseCpuAction(state, waiting, { difficulty: 'hard' })).toBeNull();
    expect(chooseCpuAction({ ...state, status: 'finished' }, state.activeSeat, { difficulty: 'hard' })).toBeNull();
  });

  it('elige siempre una acción legal en las tres dificultades', () => {
    const difficulties: CpuDifficulty[] = ['easy', 'normal', 'hard'];
    for (const difficulty of difficulties) {
      const state = battle();
      const action = chooseCpuAction(state, state.activeSeat, { difficulty, random: () => 0.37 });
      expect(action).not.toBeNull();
      expect(isEnabled(state, state.activeSeat, action)).toBe(true);
    }
  });

  it('la dificultad fácil prioriza el ataque básico', () => {
    const state = battle();
    const action = chooseCpuAction(state, state.activeSeat, { difficulty: 'easy', random: () => 0 });
    expect(action).toEqual({ type: 'basic' });
  });

  it('remata con la acción más barata cuando el rival está a un golpe', () => {
    const state = battle();
    const seat = state.activeSeat;
    state.fighters[seat === 0 ? 1 : 0].hp = 1;
    const action = chooseCpuAction(state, seat, { difficulty: 'hard', random: () => 0.5 });
    expect(action).toEqual({ type: 'basic' });
  });

  it('puede completar una batalla entera CPU contra CPU sin acciones ilegales', () => {
    let state = battle(987654);
    let turns = 0;
    while (state.status === 'active' && turns < 200) {
      const seat = state.activeSeat;
      const action = chooseCpuAction(state, seat, { difficulty: 'hard', random: () => 0.42 });
      expect(action).not.toBeNull();
      expect(isEnabled(state, seat, action)).toBe(true);
      state = applyAction(state, seat, action!);
      turns += 1;
    }
    expect(state.status).toBe('finished');
    expect(turns).toBeLessThan(200);
  });
});
