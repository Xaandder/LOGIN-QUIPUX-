import { TestBed } from '@angular/core/testing';
import type { PlayerSetup } from '@obp/shared';
import { LocalBattleService } from './local-battle.service';

const PLAYERS: readonly [PlayerSetup, PlayerSetup] = [
  { playerId: 'p1', characterId: 'monkey-d-luffy' },
  { playerId: 'p2', characterId: 'roronoa-zoro' },
];

function startBattle(service: LocalBattleService) {
  const result = service.start(PLAYERS, {
    seed: 12345,
    battleId: 'prueba-local-1',
    names: ['Ana', 'Beto'],
  });
  expect(result.ok).toBe(true);
  return service.state()!;
}

describe('LocalBattleService', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('inicia una batalla determinista con nombres y sin exponer la semilla', () => {
    const service = TestBed.inject(LocalBattleService);
    const state = startBattle(service);

    expect(service.battleId()).toBe('prueba-local-1');
    expect(service.names()).toEqual(['Ana', 'Beto']);
    expect(state.status).toBe('active');
    expect(state.fighters).toHaveLength(2);
    expect(state.fighters[0].characterId).toBe('monkey-d-luffy');
    expect('rngState' in state).toBe(false);
  });

  it('rechaza acciones del jugador que no tiene el turno', () => {
    const service = TestBed.inject(LocalBattleService);
    const state = startBattle(service);
    const waitingSeat = state.activeSeat === 0 ? 1 : 0;
    const anyAction = service.legalActions(waitingSeat)[0];
    expect(anyAction).toBeDefined();

    const result = service.act(waitingSeat, anyAction.action);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe('NOT_YOUR_TURN');
    }
    expect(service.state()).toEqual(state);
  });

  it('aplica una acción legal y cede el turno al rival', () => {
    const service = TestBed.inject(LocalBattleService);
    const state = startBattle(service);
    const seat = state.activeSeat;
    const legal = service.legalActions(seat).find((entry) => entry.enabled);
    expect(legal).toBeDefined();

    const result = service.act(seat, legal!.action);
    expect(result.ok).toBe(true);
    const next = service.state()!;
    expect(next.status === 'active' ? next.activeSeat : null).not.toBe(seat);
    expect(next.log.length).toBeGreaterThan(state.log.length);
  });

  it('declara ganador al rival cuando un jugador se rinde', () => {
    const service = TestBed.inject(LocalBattleService);
    const state = startBattle(service);
    const seat = state.activeSeat;

    const result = service.forfeit(seat);
    expect(result.ok).toBe(true);
    expect(service.finished()).toBe(true);
    expect(service.winnerSeat()).toBe(seat === 0 ? 1 : 0);
    const lastEvent = service.state()?.log.at(-1);
    expect(lastEvent).toMatchObject({ type: 'battle_ended', reason: 'surrender' });
  });

  it('devuelve un error controlado si se actúa sin combate', () => {
    const service = TestBed.inject(LocalBattleService);
    const result = service.act(0, { type: 'basic' });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe('BATTLE_NOT_STARTED');
    }
  });

  it('la CPU elige una acción legal con el mismo motor', () => {
    const service = TestBed.inject(LocalBattleService);
    const state = startBattle(service);
    const cpuSeat = state.activeSeat === 0 ? 1 : 0;
    if (state.activeSeat !== cpuSeat) {
      // Fuerza el turno de la CPU para comprobar que la decisión usa las acciones legales.
      service.act(state.activeSeat, { type: 'basic' });
    }
    const current = service.state()!;
    const action = service.cpuAction(current.activeSeat, () => 0.3);
    expect(action).not.toBeNull();
    expect(service.legalActions(current.activeSeat).some((entry) => entry.enabled)).toBe(true);
    const result = service.act(current.activeSeat, action!);
    expect(result.ok).toBe(true);
  });

  it('limpia el estado al reiniciar', () => {
    const service = TestBed.inject(LocalBattleService);
    startBattle(service);
    service.reset();
    expect(service.state()).toBeNull();
    expect(service.battleId()).toBeNull();
    expect(service.names()).toEqual(['Jugador', 'CPU']);
    expect(service.difficulty()).toBe('normal');
    expect(service.stage()).toBeNull();
  });
});
