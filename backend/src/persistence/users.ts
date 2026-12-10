import type { MatchHistoryItem, MeResponse, UserDto } from '@obp/shared';
import { getPrisma } from '../db.js';
import {
  getUnlockedCharacterIdsForUser,
  seedCharacterCatalog,
  syncUnlockedCharacters,
} from './progression.js';

function toUserDto(user: {
  id: string;
  email: string;
  profile: { displayName: string; avatarUrl: string | null } | null;
}): UserDto {
  return {
    id: user.id,
    email: user.email,
    displayName: user.profile?.displayName ?? user.email.split('@')[0] ?? 'Jugador',
    avatarUrl: user.profile?.avatarUrl ?? null,
  };
}

/** Carga (o crea) el usuario de Google, su perfil y sus estadísticas. */
export async function upsertGoogleUser(input: {
  googleSub: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
}): Promise<string> {
  const prisma = getPrisma();
  const user = await prisma.user.upsert({
    where: { googleSub: input.googleSub },
    create: {
      googleSub: input.googleSub,
      email: input.email,
      profile: {
        create: {
          displayName: input.displayName,
          avatarUrl: input.avatarUrl,
        },
      },
      stats: { create: {} },
    },
    update: {
      email: input.email,
      profile: {
        upsert: {
          create: { displayName: input.displayName, avatarUrl: input.avatarUrl },
          update: { displayName: input.displayName, avatarUrl: input.avatarUrl },
        },
      },
      stats: { upsert: { create: {}, update: {} } },
    },
    select: { id: true },
  });

  // Los cuatro personajes iniciales deben existir como desbloqueos explícitos.
  await syncUnlockedCharacters(user.id);
  return user.id;
}

export interface SupabaseUserInput {
  supabaseUserId: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  googleSub: string | null;
}

interface ExistingUserRef {
  id: string;
  supabaseUserId: string | null;
}

function isUniqueConstraintError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 'P2002';
}

/**
 * Busca una cuenta ya existente en este orden: Supabase, email y Google.
 * Así un usuario que ya jugaba con Google conserva su progreso al entrar por Supabase.
 */
async function findExistingSupabaseUser(input: SupabaseUserInput): Promise<ExistingUserRef | null> {
  const prisma = getPrisma();
  const select = { id: true, supabaseUserId: true } as const;

  const bySupabase = await prisma.user.findUnique({
    where: { supabaseUserId: input.supabaseUserId },
    select,
  });
  if (bySupabase) {
    return bySupabase;
  }

  const byEmail = await prisma.user.findUnique({ where: { email: input.email }, select });
  if (byEmail) {
    return byEmail;
  }

  if (input.googleSub) {
    return prisma.user.findUnique({ where: { googleSub: input.googleSub }, select });
  }
  return null;
}

/**
 * Actualiza perfil y estadísticas de una cuenta existente. Solo escribe
 * `supabaseUserId` cuando era NULL: si el email o el `googleSub` ya estaban vinculados
 * a otra identidad de Supabase, se conserva el vínculo existente. El email no se
 * modifica para no romper la restricción UNIQUE ni apropiarse de otra cuenta.
 */
async function refreshSupabaseUser(existing: ExistingUserRef, input: SupabaseUserInput): Promise<string> {
  const prisma = getPrisma();
  const updated = await prisma.user.update({
    where: { id: existing.id },
    data: {
      ...(existing.supabaseUserId === null ? { supabaseUserId: input.supabaseUserId } : {}),
      profile: {
        upsert: {
          create: { displayName: input.displayName, avatarUrl: input.avatarUrl },
          update: { displayName: input.displayName, avatarUrl: input.avatarUrl },
        },
      },
      stats: { upsert: { create: {}, update: {} } },
    },
    select: { id: true },
  });
  return updated.id;
}

async function createSupabaseUser(input: SupabaseUserInput): Promise<string> {
  const prisma = getPrisma();
  // El catálogo debe existir antes de crear los desbloqueos iniciales. Se siembra
  // solo en la creación (no en cada petición) y cubre también el bearer directo de
  // requireAuth, que no pasa por la ruta del bridge.
  await seedCharacterCatalog(prisma);
  try {
    const created = await prisma.user.create({
      data: {
        supabaseUserId: input.supabaseUserId,
        // googleSub es obligatorio en el esquema; si Supabase no aporta el sub de
        // Google se usa un marcador estable derivado del id de Supabase.
        googleSub: input.googleSub ?? `supabase:${input.supabaseUserId}`,
        email: input.email,
        profile: {
          create: { displayName: input.displayName, avatarUrl: input.avatarUrl },
        },
        stats: { create: {} },
      },
      select: { id: true },
    });
    return created.id;
  } catch (error) {
    // Dos peticiones simultáneas del mismo usuario pueden chocar en el UNIQUE:
    // se recupera la fila ganadora en lugar de fallar o duplicar la cuenta.
    if (!isUniqueConstraintError(error)) {
      throw error;
    }
    const existing = await findExistingSupabaseUser(input);
    if (!existing) {
      throw error;
    }
    return refreshSupabaseUser(existing, input);
  }
}

/**
 * Crea o recupera el usuario autenticado por Supabase sin duplicar cuentas ni perder
 * progreso. Los desbloqueos se sincronizan con sus victorias actuales.
 */
export async function upsertSupabaseUser(input: SupabaseUserInput): Promise<string> {
  const existing = await findExistingSupabaseUser(input);
  const userId = existing
    ? await refreshSupabaseUser(existing, input)
    : await createSupabaseUser(input);
  await syncUnlockedCharacters(userId);
  return userId;
}

export async function findMe(userId: string): Promise<MeResponse | null> {
  const prisma = getPrisma();
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      profile: { select: { displayName: true, avatarUrl: true } },
      stats: {
        select: { wins: true, losses: true, draws: true, matchesPlayed: true },
      },
    },
  });
  if (!user) {
    return null;
  }
  const unlockedCharacterIds = await getUnlockedCharacterIdsForUser(user.id, user.stats?.wins ?? 0);
  return {
    user: toUserDto(user),
    stats: {
      wins: user.stats?.wins ?? 0,
      losses: user.stats?.losses ?? 0,
      draws: user.stats?.draws ?? 0,
      matchesPlayed: user.stats?.matchesPlayed ?? 0,
    },
    unlockedCharacterIds,
  };
}

export async function listMatchHistory(userId: string): Promise<MatchHistoryItem[]> {
  const prisma = getPrisma();
  const results = await prisma.matchResult.findMany({
    where: { userId, match: { status: { in: ['FINISHED', 'ABANDONED'] } } },
    orderBy: { match: { finishedAt: 'desc' } },
    take: 50,
    select: {
      result: true,
      match: {
        select: {
          id: true,
          finishedAt: true,
          participants: { select: { userId: true, characterId: true } },
        },
      },
    },
  });

  return results.map((row) => {
    const own = row.match.participants.find((participant) => participant.userId === userId);
    const rival = row.match.participants.find((participant) => participant.userId !== userId);
    return {
      id: row.match.id,
      finishedAt: (row.match.finishedAt ?? new Date()).toISOString(),
      result: row.result.toLowerCase() as MatchHistoryItem['result'],
      characterId: own?.characterId ?? 'unknown',
      opponentCharacterId: rival?.characterId ?? null,
    };
  });
}
