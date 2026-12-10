import { getUnlockedCharacterIds, listCharacters } from '@obp/shared';
import type { PrismaClient } from '../generated/prisma/client.js';
import { getPrisma } from '../db.js';

export async function getUnlockedCharacterIdsForUser(userId: string): Promise<string[]>;
export async function getUnlockedCharacterIdsForUser(userId: string, wins: number): Promise<string[]>;
export async function getUnlockedCharacterIdsForUser(userId: string, wins?: number): Promise<string[]> {
  const prisma = getPrisma();
  const stats =
    wins === undefined
      ? await prisma.playerStats.findUnique({ where: { userId }, select: { wins: true } })
      : { wins };
  const rows = await prisma.unlockedCharacter.findMany({
    where: { userId },
    select: { characterId: true },
  });
  const ids = new Set(getUnlockedCharacterIds(stats?.wins ?? 0));
  for (const row of rows) {
    ids.add(row.characterId);
  }
  return [...ids];
}

/**
 * Crea las filas de desbloqueo que corresponden a las victorias actuales.
 * Es idempotente: `skipDuplicates` evita duplicados por la clave (userId, characterId).
 */
export async function syncUnlockedCharacters(userId: string, wins?: number): Promise<string[]> {
  const prisma = getPrisma();
  const currentWins =
    wins ??
    (await prisma.playerStats.findUnique({ where: { userId }, select: { wins: true } }))?.wins ??
    0;
  const ids = getUnlockedCharacterIds(currentWins);
  await prisma.unlockedCharacter.createMany({
    data: ids.map((characterId) => ({ userId, characterId })),
    skipDuplicates: true,
  });
  return ids;
}

/**
 * Seed idempotente del catálogo. La tabla Character existe para integridad
 * referencial; los datos completos siguen en @obp/shared.
 */
export async function seedCharacterCatalog(client?: PrismaClient): Promise<number> {
  const prisma = client ?? getPrisma();
  const characters = listCharacters();
  for (const character of characters) {
    await prisma.character.upsert({
      where: { id: character.id },
      create: {
        id: character.id,
        name: character.name,
        description: character.description,
      },
      update: {
        name: character.name,
        description: character.description,
      },
    });
  }
  return characters.length;
}
