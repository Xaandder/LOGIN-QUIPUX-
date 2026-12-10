import { getUnlockedCharacterIds } from '@obp/shared';
import { getPrisma } from '../db.js';

export interface CreateOnlineMatchInput {
  matchId: string;
  seed: number;
  participants: { userId: string; seat: 0 | 1; characterId: string }[];
}

export interface FinishOnlineMatchInput {
  matchId: string;
  winnerSeat: 0 | 1 | null;
  reason: 'ko' | 'timeout' | 'surrender' | 'disconnect';
}

const END_REASON = {
  ko: 'KO',
  timeout: 'TIMEOUT',
  surrender: 'SURRENDER',
  disconnect: 'DISCONNECT',
} as const;

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'P2002'
  );
}

/**
 * Registra el inicio de una partida online. Es idempotente por matchId: un
 * reintento del realtime no duplica participantes ni resultados.
 */
export async function createOnlineMatch(input: CreateOnlineMatchInput): Promise<void> {
  const prisma = getPrisma();
  const seats = new Set(input.participants.map((participant) => participant.seat));
  if (input.participants.length !== 2 || !seats.has(0) || !seats.has(1)) {
    throw new Error('La partida debe tener exactamente dos asientos (0 y 1).');
  }
  try {
    await prisma.match.create({
      data: {
        id: input.matchId,
        mode: 'ONLINE',
        seed: input.seed,
        status: 'IN_PROGRESS',
        participants: {
          create: input.participants.map((participant) => ({
            userId: participant.userId,
            seat: participant.seat,
            characterId: participant.characterId,
          })),
        },
      },
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return;
    }
    throw error;
  }
}

/**
 * Cierra la partida y reparte estadísticas y desbloqueos en una sola transacción.
 * `Match.rewardsGranted` se actualiza con un updateMany condicional: solo la
 * primera llamada procesa recompensas, aunque dos finalizaciones lleguen a la vez.
 */
export async function finishOnlineMatch(input: FinishOnlineMatchInput): Promise<boolean> {
  const prisma = getPrisma();
  return prisma.$transaction(async (tx) => {
    const updated = await tx.match.updateMany({
      where: {
        id: input.matchId,
        status: 'IN_PROGRESS',
        rewardsGranted: false,
      },
      data: {
        status: 'FINISHED',
        winnerSeat: input.winnerSeat,
        endReason: END_REASON[input.reason],
        finishedAt: new Date(),
        rewardsGranted: true,
      },
    });
    if (updated.count === 0) {
      return false;
    }

    const participants = await tx.matchParticipant.findMany({
      where: { matchId: input.matchId },
      select: { userId: true, seat: true },
    });
    if (participants.length !== 2) {
      throw new Error('La partida no tiene dos participantes.');
    }

    for (const participant of participants) {
      const result =
        input.winnerSeat === null
          ? 'DRAW'
          : participant.seat === input.winnerSeat
            ? 'WIN'
            : input.reason === 'disconnect'
              ? 'ABANDONED'
              : 'LOSS';

      await tx.matchResult.create({
        data: {
          matchId: input.matchId,
          userId: participant.userId,
          result,
        },
      });
      await tx.playerStats.upsert({
        where: { userId: participant.userId },
        create: {
          userId: participant.userId,
          wins: result === 'WIN' ? 1 : 0,
          losses: result === 'LOSS' ? 1 : 0,
          draws: result === 'DRAW' ? 1 : 0,
          abandoned: result === 'ABANDONED' ? 1 : 0,
          matchesPlayed: 1,
        },
        update: {
          wins: result === 'WIN' ? { increment: 1 } : undefined,
          losses: result === 'LOSS' ? { increment: 1 } : undefined,
          draws: result === 'DRAW' ? { increment: 1 } : undefined,
          abandoned: result === 'ABANDONED' ? { increment: 1 } : undefined,
          matchesPlayed: { increment: 1 },
        },
      });

      if (result === 'WIN') {
        const stats = await tx.playerStats.findUnique({
          where: { userId: participant.userId },
          select: { wins: true },
        });
        const ids = getUnlockedCharacterIds(stats?.wins ?? 0);
        await tx.unlockedCharacter.createMany({
          data: ids.map((characterId) => ({ userId: participant.userId, characterId })),
          skipDuplicates: true,
        });
      }
    }

    return true;
  });
}
