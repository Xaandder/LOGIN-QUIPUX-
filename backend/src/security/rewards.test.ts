import { beforeEach, describe, expect, it, vi } from 'vitest';

/*
 * Doble en memoria de Prisma: reproduce las restricciones únicas del esquema
 * (Match.id, MatchParticipant [matchId, seat] y [matchId, userId], MatchResult [matchId, userId])
 * y la condición de updateMany. No sustituye a PostgreSQL: la prueba con base real está en
 * persistence/matches.test.ts. Aquí se comprueba la lógica de matches.ts sin azar ni red.
 */

interface MatchRow {
  id: string;
  status: string;
  rewardsGranted: boolean;
  winnerSeat: number | null;
  endReason: string | null;
  finishedAt: Date | null;
  participants: { matchId: string; userId: string; seat: number; characterId: string }[];
}

interface StatsRow {
  userId: string;
  wins: number;
  losses: number;
  draws: number;
  abandoned: number;
  matchesPlayed: number;
}

const memory = vi.hoisted(() => ({
  matches: new Map<string, unknown>(),
  results: [] as { matchId: string; userId: string; result: string }[],
  stats: new Map<string, unknown>(),
  unlocked: new Set<string>(),
}));

function uniqueError(): Error & { code: string } {
  return Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
}

const fakeTx = vi.hoisted(() => {
  return {
    match: {
      async create({ data }: { data: { id: string; status: string; seed: number; participants: { create: { userId: string; seat: number; characterId: string }[] } } }) {
        if (memory.matches.has(data.id)) {
          throw Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
        }
        const row: MatchRow = {
          id: data.id,
          status: data.status,
          rewardsGranted: false,
          winnerSeat: null,
          endReason: null,
          finishedAt: null,
          participants: data.participants.create.map((p) => ({ matchId: data.id, ...p })),
        };
        memory.matches.set(data.id, row);
        return row;
      },
      async updateMany({
        where,
        data,
      }: {
        where: { id: string; status: string; rewardsGranted: boolean };
        data: Partial<MatchRow>;
      }) {
        const row = memory.matches.get(where.id) as MatchRow | undefined;
        if (!row || row.status !== where.status || row.rewardsGranted !== where.rewardsGranted) {
          return { count: 0 };
        }
        Object.assign(row, data);
        return { count: 1 };
      },
    },
    matchParticipant: {
      async findMany({ where }: { where: { matchId: string } }) {
        const row = memory.matches.get(where.matchId) as MatchRow | undefined;
        return (row?.participants ?? []).map((p) => ({ userId: p.userId, seat: p.seat }));
      },
    },
    matchResult: {
      async create({ data }: { data: { matchId: string; userId: string; result: string } }) {
        const duplicate = memory.results.some((r) => r.matchId === data.matchId && r.userId === data.userId);
        if (duplicate) {
          throw uniqueError();
        }
        memory.results.push(data);
        return data;
      },
    },
    playerStats: {
      async upsert({
        where,
        create,
        update,
      }: {
        where: { userId: string };
        create: Omit<StatsRow, 'abandoned'> & { abandoned?: number };
        update: Partial<Record<'wins' | 'losses' | 'draws' | 'abandoned' | 'matchesPlayed', { increment: number } | undefined>>;
      }) {
        const current = memory.stats.get(where.userId) as StatsRow | undefined;
        if (!current) {
          const row: StatsRow = { abandoned: 0, ...create } as StatsRow;
          memory.stats.set(where.userId, row);
          return row;
        }
        for (const key of ['wins', 'losses', 'draws', 'abandoned', 'matchesPlayed'] as const) {
          const change = update[key];
          if (change) {
            current[key] += change.increment;
          }
        }
        return current;
      },
      async findUnique({ where }: { where: { userId: string } }) {
        return memory.stats.get(where.userId) ?? null;
      },
    },
    unlockedCharacter: {
      async createMany({ data }: { data: { userId: string; characterId: string }[] }) {
        let count = 0;
        for (const row of data) {
          const key = `${row.userId}:${row.characterId}`;
          if (!memory.unlocked.has(key)) {
            memory.unlocked.add(key);
            count += 1;
          }
        }
        return { count };
      },
    },
  };
});

const fakePrisma = vi.hoisted(() => ({
  match: fakeTx.match,
  matchParticipant: fakeTx.matchParticipant,
  matchResult: fakeTx.matchResult,
  playerStats: fakeTx.playerStats,
  unlockedCharacter: fakeTx.unlockedCharacter,
  async $transaction<T>(fn: (tx: typeof fakeTx) => Promise<T>): Promise<T> {
    return fn(fakeTx);
  },
}));

vi.mock('../db.js', () => ({
  getPrisma: () => fakePrisma,
}));

import { createOnlineMatch, finishOnlineMatch } from '../persistence/matches.js';

const WINNER = 'usuario-ganador';
const LOSER = 'usuario-perdedor';

function startMatch(matchId: string) {
  return createOnlineMatch({
    matchId,
    seed: 7,
    participants: [
      { userId: WINNER, seat: 0, characterId: 'monkey-d-luffy' },
      { userId: LOSER, seat: 1, characterId: 'roronoa-zoro' },
    ],
  });
}

beforeEach(() => {
  memory.matches.clear();
  memory.results.length = 0;
  memory.stats.clear();
  memory.unlocked.clear();
});

describe('recompensas: una partida solo otorga victorias una vez', () => {
  it('finalizar dos veces la misma partida suma una sola victoria', async () => {
    await startMatch('partida-1');
    await expect(finishOnlineMatch({ matchId: 'partida-1', winnerSeat: 0, reason: 'ko' })).resolves.toBe(true);
    await expect(finishOnlineMatch({ matchId: 'partida-1', winnerSeat: 0, reason: 'ko' })).resolves.toBe(false);

    const winner = memory.stats.get(WINNER) as StatsRow;
    const loser = memory.stats.get(LOSER) as StatsRow;
    expect(winner).toMatchObject({ wins: 1, losses: 0, matchesPlayed: 1 });
    expect(loser).toMatchObject({ wins: 0, losses: 1, matchesPlayed: 1 });
    expect(memory.results.filter((r) => r.matchId === 'partida-1')).toHaveLength(2);
  });

  it('un segundo cierre con otro ganador no altera ni el marcador ni el resultado', async () => {
    await startMatch('partida-2');
    await finishOnlineMatch({ matchId: 'partida-2', winnerSeat: 0, reason: 'ko' });
    await expect(finishOnlineMatch({ matchId: 'partida-2', winnerSeat: 1, reason: 'surrender' })).resolves.toBe(false);

    expect(memory.stats.get(WINNER)).toMatchObject({ wins: 1, losses: 0 });
    expect(memory.stats.get(LOSER)).toMatchObject({ wins: 0, losses: 1 });
    expect((memory.matches.get('partida-2') as MatchRow).winnerSeat).toBe(0);
  });

  it('dos cierres concurrentes de la misma partida: exactamente uno reparte recompensas', async () => {
    await startMatch('partida-3');
    const results = await Promise.all([
      finishOnlineMatch({ matchId: 'partida-3', winnerSeat: 0, reason: 'ko' }),
      finishOnlineMatch({ matchId: 'partida-3', winnerSeat: 0, reason: 'timeout' }),
    ]);
    expect(results.filter((value) => value === true)).toHaveLength(1);
    expect(memory.stats.get(WINNER)).toMatchObject({ wins: 1, matchesPlayed: 1 });
    expect(memory.stats.get(LOSER)).toMatchObject({ losses: 1, matchesPlayed: 1 });
  });

  it('registrar dos veces el inicio de la misma partida no duplica participantes ni resultados', async () => {
    await startMatch('partida-4');
    await expect(startMatch('partida-4')).resolves.toBeUndefined();
    expect((memory.matches.get('partida-4') as MatchRow).participants).toHaveLength(2);
    await finishOnlineMatch({ matchId: 'partida-4', winnerSeat: 0, reason: 'ko' });
    expect(memory.results.filter((r) => r.matchId === 'partida-4')).toHaveLength(2);
  });

  it('una partida inexistente no concede recompensas', async () => {
    await expect(finishOnlineMatch({ matchId: 'no-existe', winnerSeat: 0, reason: 'ko' })).resolves.toBe(false);
    expect(memory.stats.size).toBe(0);
  });

  it('rechaza crear una partida sin dos asientos distintos', async () => {
    await expect(
      createOnlineMatch({
        matchId: 'partida-mal-formada',
        seed: 1,
        participants: [{ userId: WINNER, seat: 0, characterId: 'monkey-d-luffy' }],
      }),
    ).rejects.toThrow('exactamente dos asientos');
  });

  it('desbloquea el personaje del umbral solo para el ganador', async () => {
    for (let i = 0; i < 3; i += 1) {
      const matchId = `umbral-${i}`;
      await startMatch(matchId);
      await finishOnlineMatch({ matchId, winnerSeat: 0, reason: 'ko' });
    }
    expect(memory.unlocked.has(`${WINNER}:trafalgar-law`)).toBe(true);
    expect(memory.unlocked.has(`${LOSER}:trafalgar-law`)).toBe(false);
  });
});
