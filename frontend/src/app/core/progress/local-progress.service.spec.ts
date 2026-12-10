import { TestBed } from '@angular/core/testing';
import { getUnlockedCharacterIds, PROGRESSION } from '@obp/shared';
import {
  LOCAL_PROGRESS_KEY,
  LocalProgressService,
  parseLocalProgress,
} from './local-progress.service';

const EMPTY_PROGRESS = {
  version: 2,
  wins: 0,
  losses: 0,
  draws: 0,
  recordedBattleIds: [],
  matches: [],
};

function freshService(): LocalProgressService {
  TestBed.resetTestingModule();
  localStorage.clear();
  return TestBed.inject(LocalProgressService);
}

describe('parseLocalProgress', () => {
  it('devuelve un progreso vacío de versión 2 cuando no hay datos', () => {
    expect(parseLocalProgress(null)).toEqual(EMPTY_PROGRESS);
  });

  it('migra la versión 1 conservando las victorias y sus registros', () => {
    const parsed = parseLocalProgress(
      JSON.stringify({
        version: 1,
        wins: 2,
        recordedBattleIds: ['batalla-1', 'batalla-2'],
        victories: [
          { battleId: 'batalla-1', characterId: 'monkey-d-luffy', recordedAt: '2026-01-01T00:00:00.000Z' },
          { battleId: 'batalla-2', characterId: 'roronoa-zoro', recordedAt: '2026-01-02T00:00:00.000Z' },
        ],
      }),
    );
    expect(parsed.version).toBe(2);
    expect(parsed.wins).toBe(2);
    expect(parsed.losses).toBe(0);
    expect(parsed.draws).toBe(0);
    expect(parsed.recordedBattleIds).toEqual(['batalla-1', 'batalla-2']);
    expect(parsed.matches).toEqual([
      {
        battleId: 'batalla-1',
        outcome: 'win',
        characterId: 'monkey-d-luffy',
        opponentCharacterId: null,
        recordedAt: '2026-01-01T00:00:00.000Z',
      },
      {
        battleId: 'batalla-2',
        outcome: 'win',
        characterId: 'roronoa-zoro',
        opponentCharacterId: null,
        recordedAt: '2026-01-02T00:00:00.000Z',
      },
    ]);
  });

  it('descarta JSON corrupto, versiones desconocidas y contadores inválidos', () => {
    expect(parseLocalProgress('{')).toEqual(EMPTY_PROGRESS);
    expect(parseLocalProgress('[]')).toEqual(EMPTY_PROGRESS);
    expect(parseLocalProgress('{"version":3,"wins":4}')).toEqual(EMPTY_PROGRESS);
    expect(parseLocalProgress('{"version":1,"wins":-3}')).toEqual(EMPTY_PROGRESS);
    expect(parseLocalProgress('{"version":1,"wins":2.5}')).toEqual(EMPTY_PROGRESS);
    expect(parseLocalProgress('{"version":2,"wins":1,"losses":-1,"draws":0}')).toEqual(EMPTY_PROGRESS);
    expect(parseLocalProgress('{"version":2,"wins":1,"losses":1.5,"draws":0}')).toEqual(EMPTY_PROGRESS);
    expect(parseLocalProgress('{"version":2,"wins":1,"losses":1}')).toEqual(EMPTY_PROGRESS);
  });

  it('filtra ids y registros no válidos sin perder los correctos', () => {
    const parsed = parseLocalProgress(
      JSON.stringify({
        version: 2,
        wins: 1,
        losses: 1,
        draws: 0,
        recordedBattleIds: ['a', 42, '', 'b'],
        matches: [
          {
            battleId: 'a',
            outcome: 'win',
            characterId: 'monkey-d-luffy',
            opponentCharacterId: 'kaido',
            recordedAt: '2026-01-01T00:00:00.000Z',
          },
          {
            battleId: 'b',
            outcome: 'victory',
            characterId: 'monkey-d-luffy',
            opponentCharacterId: null,
            recordedAt: '2026-01-02T00:00:00.000Z',
          },
          { battleId: 7, outcome: 'loss', characterId: null, opponentCharacterId: null, recordedAt: 'x' },
          {
            battleId: 'c',
            outcome: 'loss',
            characterId: 'sanji',
            opponentCharacterId: 'nami',
            recordedAt: '2026-01-03T00:00:00.000Z',
          },
        ],
      }),
    );
    expect(parsed.wins).toBe(1);
    expect(parsed.losses).toBe(1);
    expect(parsed.recordedBattleIds).toEqual(['a', 'b']);
    expect(parsed.matches.map((match) => match.battleId)).toEqual(['a', 'c']);
  });

  it('recorta el historial a los últimos 100 registros y 500 ids', () => {
    const ids = Array.from({ length: 510 }, (_, index) => `id-${index}`);
    const matches = ids.map((battleId) => ({
      battleId,
      outcome: 'win',
      characterId: 'monkey-d-luffy',
      opponentCharacterId: 'kaido',
      recordedAt: '2026-01-01T00:00:00.000Z',
    }));
    const parsed = parseLocalProgress(
      JSON.stringify({ version: 2, wins: 510, losses: 0, draws: 0, recordedBattleIds: ids, matches }),
    );
    expect(parsed.recordedBattleIds).toHaveLength(500);
    expect(parsed.recordedBattleIds[0]).toBe('id-10');
    expect(parsed.matches).toHaveLength(100);
    expect(parsed.matches[0]?.battleId).toBe('id-410');
  });
});

describe('LocalProgressService', () => {
  afterEach(() => localStorage.clear());

  it('empieza sin partidas y desbloquea solo los personajes iniciales', () => {
    const service = freshService();
    expect(service.progress()).toEqual(EMPTY_PROGRESS);
    expect(service.matchesPlayed()).toBe(0);
    expect(service.matches()).toEqual([]);
    expect(service.unlockedCharacterIds()).toEqual(getUnlockedCharacterIds(0));
    expect(service.unlockedCharacterIds().sort()).toEqual([...PROGRESSION.initialCharacterIds].sort());
    expect(service.isUnlocked('monkey-d-luffy')).toBe(true);
    expect(service.isUnlocked('kaido')).toBe(false);
  });

  it('registra una victoria del Jugador 1 y guarda el registro completo', () => {
    const service = freshService();
    const outcome = service.recordBattle('batalla-1', 0, ['monkey-d-luffy', 'kaido']);
    expect(outcome).toBe('win');
    expect(service.wins()).toBe(1);
    expect(service.losses()).toBe(0);
    expect(service.draws()).toBe(0);
    expect(service.matchesPlayed()).toBe(1);
    expect(service.matches()).toHaveLength(1);
    expect(service.matches()[0]).toMatchObject({
      battleId: 'batalla-1',
      outcome: 'win',
      characterId: 'monkey-d-luffy',
      opponentCharacterId: 'kaido',
    });
  });

  it('registra una derrota del Jugador 1 sin sumar victorias', () => {
    const service = freshService();
    expect(service.recordBattle('batalla-2', 1, ['sanji', 'roronoa-zoro'])).toBe('loss');
    expect(service.wins()).toBe(0);
    expect(service.losses()).toBe(1);
    expect(service.draws()).toBe(0);
    expect(service.matchesPlayed()).toBe(1);
    expect(service.matches()[0]?.outcome).toBe('loss');
  });

  it('registra un empate y suma partidas jugadas', () => {
    const service = freshService();
    expect(service.recordBattle('batalla-3', null, ['nami', 'sanji'])).toBe('draw');
    expect(service.wins()).toBe(0);
    expect(service.losses()).toBe(0);
    expect(service.draws()).toBe(1);
    expect(service.matchesPlayed()).toBe(1);
    expect(service.matches()[0]?.outcome).toBe('draw');
  });

  it('cuenta cada batalla una sola vez', () => {
    const service = freshService();
    expect(service.recordBattle('batalla-4', 0, ['monkey-d-luffy', 'kaido'])).toBe('win');
    expect(service.recordBattle('batalla-4', 0, ['monkey-d-luffy', 'kaido'])).toBeNull();
    expect(service.recordBattle('batalla-4', 1, ['monkey-d-luffy', 'kaido'])).toBeNull();
    expect(service.wins()).toBe(1);
    expect(service.losses()).toBe(0);
    expect(service.matches()).toHaveLength(1);
  });

  it('rechaza batallas sin identificador válido o sin personaje del Jugador 1', () => {
    const service = freshService();
    expect(service.recordBattle('', 0, ['monkey-d-luffy', 'kaido'])).toBeNull();
    expect(service.recordBattle('x'.repeat(65), 0, ['monkey-d-luffy', 'kaido'])).toBeNull();
    expect(service.recordBattle('batalla-5', 0, [null, 'kaido'])).toBeNull();
    expect(service.recordBattle('batalla-6', 0, ['', 'kaido'])).toBeNull();
    expect(service.matchesPlayed()).toBe(0);
    expect(service.matches()).toEqual([]);
  });

  it('una derrota no desbloquea personajes', () => {
    const service = freshService();
    for (let index = 0; index < 3; index += 1) {
      expect(service.recordBattle(`derrota-${index}`, 1, ['sanji', 'kaido'])).toBe('loss');
    }
    expect(service.losses()).toBe(3);
    expect(service.wins()).toBe(0);
    expect(service.isUnlocked('trafalgar-law')).toBe(false);
  });

  it('desbloquea personajes al alcanzar victorias', () => {
    const service = freshService();
    for (let index = 0; index < 3; index += 1) {
      expect(service.recordBattle(`victoria-${index}`, 0, ['sanji', 'kaido'])).toBe('win');
    }
    expect(service.wins()).toBe(3);
    expect(service.isUnlocked('trafalgar-law')).toBe(true);
  });

  it('persiste victorias, derrotas, empates e historial en localStorage', () => {
    const service = freshService();
    service.recordBattle('batalla-7', 0, ['roronoa-zoro', 'kaido']);
    service.recordBattle('batalla-8', 1, ['roronoa-zoro', 'kaido']);
    service.recordBattle('batalla-9', null, ['roronoa-zoro', 'kaido']);

    const raw = localStorage.getItem(LOCAL_PROGRESS_KEY);
    expect(raw).not.toBeNull();
    const stored = parseLocalProgress(raw);
    expect(stored.version).toBe(2);
    expect(stored.wins).toBe(1);
    expect(stored.losses).toBe(1);
    expect(stored.draws).toBe(1);
    expect(stored.matches.map((match) => match.battleId)).toEqual(['batalla-7', 'batalla-8', 'batalla-9']);

    TestBed.resetTestingModule();
    const reloaded = TestBed.inject(LocalProgressService);
    expect(reloaded.wins()).toBe(1);
    expect(reloaded.losses()).toBe(1);
    expect(reloaded.draws()).toBe(1);
    expect(reloaded.matchesPlayed()).toBe(3);
    expect(reloaded.matches()).toHaveLength(3);
  });

  it('recupera un progreso guardado con la versión anterior', () => {
    TestBed.resetTestingModule();
    localStorage.clear();
    localStorage.setItem(
      LOCAL_PROGRESS_KEY,
      JSON.stringify({
        version: 1,
        wins: 1,
        recordedBattleIds: ['antigua'],
        victories: [{ battleId: 'antigua', characterId: 'sanji', recordedAt: '2026-01-01T00:00:00.000Z' }],
      }),
    );
    const service = TestBed.inject(LocalProgressService);
    expect(service.wins()).toBe(1);
    expect(service.losses()).toBe(0);
    expect(service.matchesPlayed()).toBe(1);
    expect(service.matches()[0]?.outcome).toBe('win');
  });

  it('no vuelve a contar una batalla después de recargar el servicio', () => {
    const service = freshService();
    expect(service.recordBattle('batalla-repetida', 0, ['monkey-d-luffy', 'kaido'])).toBe('win');

    TestBed.resetTestingModule();
    const reloaded = TestBed.inject(LocalProgressService);
    expect(reloaded.recordBattle('batalla-repetida', 0, ['monkey-d-luffy', 'kaido'])).toBeNull();
    expect(reloaded.recordBattle('batalla-repetida', 1, ['monkey-d-luffy', 'kaido'])).toBeNull();
    expect(reloaded.wins()).toBe(1);
    expect(reloaded.losses()).toBe(0);
    expect(reloaded.matchesPlayed()).toBe(1);
    expect(reloaded.matches()).toHaveLength(1);
  });

  it('recorta el historial a 100 partidas aunque se registren más', () => {
    const service = freshService();
    for (let index = 0; index < 105; index += 1) {
      expect(service.recordBattle(`partida-${index}`, 0, ['monkey-d-luffy', 'kaido'])).toBe('win');
    }
    expect(service.wins()).toBe(105);
    expect(service.matchesPlayed()).toBe(105);
    expect(service.matches()).toHaveLength(100);
    expect(service.matches()[0]?.battleId).toBe('partida-5');
    expect(service.matches()[99]?.battleId).toBe('partida-104');
  });

  it('migra la versión anterior y sigue contando derrotas nuevas', () => {
    TestBed.resetTestingModule();
    localStorage.clear();
    localStorage.setItem(
      LOCAL_PROGRESS_KEY,
      JSON.stringify({
        version: 1,
        wins: 2,
        recordedBattleIds: ['antigua-1', 'antigua-2'],
        victories: [
          { battleId: 'antigua-1', characterId: 'sanji', recordedAt: '2026-01-01T00:00:00.000Z' },
          { battleId: 'antigua-2', characterId: 'sanji', recordedAt: '2026-01-02T00:00:00.000Z' },
        ],
      }),
    );
    const service = TestBed.inject(LocalProgressService);
    expect(service.recordBattle('nueva-derrota', 1, ['sanji', 'kaido'])).toBe('loss');
    expect(service.wins()).toBe(2);
    expect(service.losses()).toBe(1);
    expect(service.draws()).toBe(0);
    expect(service.matchesPlayed()).toBe(3);
    expect(service.matches().map((match) => match.outcome)).toEqual(['win', 'win', 'loss']);
  });

  it('un empate no desbloquea personajes', () => {
    const service = freshService();
    for (let index = 0; index < 3; index += 1) {
      expect(service.recordBattle(`empate-${index}`, null, ['nami', 'kaido'])).toBe('draw');
    }
    expect(service.draws()).toBe(3);
    expect(service.wins()).toBe(0);
    expect(service.isUnlocked('trafalgar-law')).toBe(false);
  });
});
