import { describe, expect, it } from 'vitest';
import { applyStatus, createBattle, expireStatuses, hasStatus, tickDamageOverTime } from '../src/index.js';

function battle() {
  return createBattle(
    [
      { playerId: 'p1', characterId: 'monkey-d-luffy' },
      { playerId: 'p2', characterId: 'trafalgar-law' },
    ],
    7,
  );
}

describe('estados alterados', () => {
  it('aplica un estado con su duración', () => {
    const state = battle();
    applyStatus(state, 1, 'burn');
    const burn = state.fighters[1].statuses.find((status) => status.id === 'burn');
    expect(burn?.remainingTurns).toBe(3);
    expect(hasStatus(state.fighters[1], 'burn')).toBe(true);
  });

  it('refresca la duración en vez de duplicar el estado', () => {
    const state = battle();
    applyStatus(state, 1, 'burn');
    state.fighters[1].statuses[0].remainingTurns = 1;
    applyStatus(state, 1, 'burn');
    expect(state.fighters[1].statuses.filter((status) => status.id === 'burn')).toHaveLength(1);
    expect(state.fighters[1].statuses[0].remainingTurns).toBe(3);
  });

  it('bloquea el aturdimiento durante la inmunidad', () => {
    const state = battle();
    state.fighters[1].stunImmuneTurns = 2;
    applyStatus(state, 1, 'stun');
    expect(hasStatus(state.fighters[1], 'stun')).toBe(false);
    expect(state.log.at(-1)).toMatchObject({ type: 'status_blocked', reason: 'immunity' });
  });

  it('no permite más estados que el máximo configurado', () => {
    const state = battle();
    applyStatus(state, 1, 'burn');
    applyStatus(state, 1, 'poison');
    applyStatus(state, 1, 'paralysis');
    applyStatus(state, 1, 'attack_down');
    expect(state.fighters[1].statuses).toHaveLength(3);
    expect(state.log.at(-1)).toMatchObject({ type: 'status_blocked', reason: 'max_statuses' });
  });

  it('aplica daño periódico al inicio del turno', () => {
    const state = battle();
    state.fighters[1].hp = state.fighters[1].maxHp;
    applyStatus(state, 1, 'burn');
    const before = state.fighters[1].hp;
    tickDamageOverTime(state, 1);
    const expected = Math.max(1, Math.floor(state.fighters[1].maxHp * 0.06));
    expect(state.fighters[1].hp).toBe(before - expected);
  });

  it('expira el estado al agotar su duración', () => {
    const state = battle();
    applyStatus(state, 1, 'burn');
    state.fighters[1].statuses[0].remainingTurns = 1;
    expireStatuses(state, 1);
    expect(hasStatus(state.fighters[1], 'burn')).toBe(false);
    expect(state.log.at(-1)).toMatchObject({ type: 'status_expired', status: 'burn' });
  });
});
