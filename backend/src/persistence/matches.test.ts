import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { execSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { networkInterfaces, tmpdir } from 'node:os';
import { createServer } from 'node:net';
import path from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';
import { getUnlockedCharacterIds } from '@obp/shared';

void networkInterfaces;

let postgres: EmbeddedPostgres | null = null;
let postgresStarted = false;
let databaseUrl = '';
let prismaModule: typeof import('../db.js');
let matchesModule: typeof import('./matches.js');
let usersModule: typeof import('./users.js');
let progressionModule: typeof import('./progression.js');

/** Puerto libre asignado por el sistema: evita chocar con instancias huérfanas o con otro test en paralelo. */
function findFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      server.close(() => {
        if (address && typeof address === 'object') {
          resolve(address.port);
        } else {
          reject(new Error('No se pudo reservar un puerto libre.'));
        }
      });
    });
  });
}

beforeAll(async () => {
  const port = await findFreePort();
  const dir = path.join(tmpdir(), `obp-persistence-test-${Date.now()}`);
  postgres = new EmbeddedPostgres({
    databaseDir: dir,
    user: 'postgres',
    password: 'postgres',
    port,
    persistent: false,
    autoRehydrateSymlinks: true,
    initdbFlags: ['--locale=C'],
    postgresFlags: ['--lc-messages=C'],
    onLog: () => undefined,
    onError: () => undefined,
  });
  await postgres.initialise();
  await postgres.start();
  postgresStarted = true;
  await postgres.createDatabase('obp_test');
  databaseUrl = `postgresql://postgres:postgres@127.0.0.1:${port}/obp_test?schema=public`;
  process.env['DATABASE_URL'] = databaseUrl;

  execSync('npx prisma migrate deploy', {
    cwd: process.cwd(),
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: 'pipe',
    timeout: 120_000,
  });

  prismaModule = await import('../db.js');
  matchesModule = await import('./matches.js');
  usersModule = await import('./users.js');
  progressionModule = await import('./progression.js');
  await progressionModule.seedCharacterCatalog();
}, 180_000);

afterAll(async () => {
  await prismaModule?.disconnectPrisma().catch(() => undefined);
  // stop() espera el evento 'exit' del proceso: si la instancia nunca arrancó, ese evento no llega y
  // el hook se bloquea. Por eso solo se detiene si start() llegó a completarse.
  if (postgres && postgresStarted) {
    try {
      await postgres.stop();
    } catch (error) {
      console.error(
        '[test] no se pudo detener PostgreSQL embebido:',
        error instanceof Error ? error.message : 'error desconocido',
      );
    }
  }
}, 60_000);

async function createUser(googleSub: string, email: string): Promise<string> {
  return usersModule.upsertGoogleUser({
    googleSub,
    email,
    displayName: googleSub,
    avatarUrl: null,
  });
}

describe('persistencia PostgreSQL', () => {
  it('aplica la migración y siembra el catálogo', async () => {
    const prisma = prismaModule.getPrisma();
    expect(await prisma.character.count()).toBe(12);
  });

  it('crea usuarios, perfiles y estadísticas', async () => {
    const userId = await createUser('google-sub-1', 'luffy@example.test');
    const prisma = prismaModule.getPrisma();
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { profile: true, stats: true },
    });
    expect(user?.profile?.displayName).toBe('google-sub-1');
    expect(user?.stats?.wins).toBe(0);
  });

  it('registra una partida y reparte recompensas una sola vez', async () => {
    const winner = await createUser('google-winner', 'winner@example.test');
    const loser = await createUser('google-loser', 'loser@example.test');
    const matchId = randomUUID();
    await matchesModule.createOnlineMatch({
      matchId,
      seed: 123,
      participants: [
        { userId: winner, seat: 0, characterId: 'monkey-d-luffy' },
        { userId: loser, seat: 1, characterId: 'roronoa-zoro' },
      ],
    });

    await expect(
      matchesModule.finishOnlineMatch({ matchId, winnerSeat: 0, reason: 'ko' }),
    ).resolves.toBe(true);
    await expect(
      matchesModule.finishOnlineMatch({ matchId, winnerSeat: 0, reason: 'ko' }),
    ).resolves.toBe(false);

    const prisma = prismaModule.getPrisma();
    const winnerStats = await prisma.playerStats.findUniqueOrThrow({ where: { userId: winner } });
    const loserStats = await prisma.playerStats.findUniqueOrThrow({ where: { userId: loser } });
    expect(winnerStats).toMatchObject({ wins: 1, losses: 0, matchesPlayed: 1 });
    expect(loserStats).toMatchObject({ wins: 0, losses: 1, matchesPlayed: 1 });
    expect(await prisma.matchResult.count({ where: { matchId } })).toBe(2);
  });

  it('desbloquea el personaje del umbral al acumular victorias', async () => {
    const winner = await createUser('google-progress', 'progress@example.test');
    const loser = await createUser('google-rival', 'rival@example.test');
    for (let index = 0; index < 3; index += 1) {
      const matchId = randomUUID();
      await matchesModule.createOnlineMatch({
        matchId,
        seed: 100 + index,
        participants: [
          { userId: winner, seat: 0, characterId: 'monkey-d-luffy' },
          { userId: loser, seat: 1, characterId: 'sanji' },
        ],
      });
      await matchesModule.finishOnlineMatch({ matchId, winnerSeat: 0, reason: 'ko' });
    }
    const unlocked = await progressionModule.getUnlockedCharacterIdsForUser(winner);
    expect(unlocked).toContain('trafalgar-law');
    const prisma = prismaModule.getPrisma();
    const row = await prisma.unlockedCharacter.findUnique({
      where: { userId_characterId: { userId: winner, characterId: 'trafalgar-law' } },
    });
    expect(row).not.toBeNull();
  });

  it('es idempotente al repetir createOnlineMatch', async () => {
    const a = await createUser('google-a', 'a@example.test');
    const b = await createUser('google-b', 'b@example.test');
    const matchId = randomUUID();
    const input = {
      matchId,
      seed: 9,
      participants: [
        { userId: a, seat: 0 as const, characterId: 'monkey-d-luffy' },
        { userId: b, seat: 1 as const, characterId: 'trafalgar-law' },
      ],
    };
    await matchesModule.createOnlineMatch(input);
    await expect(matchesModule.createOnlineMatch(input)).resolves.toBeUndefined();
    const prisma = prismaModule.getPrisma();
    expect(await prisma.matchParticipant.count({ where: { matchId } })).toBe(2);
  });

  it('no permite finalizar una partida inexistente', async () => {
    await expect(
      matchesModule.finishOnlineMatch({ matchId: randomUUID(), winnerSeat: 0, reason: 'ko' }),
    ).resolves.toBe(false);
  });
});

/*
 * Integración REAL de upsertSupabaseUser sobre el mismo PostgreSQL embebido,
 * con la migración `20261207000000_add_supabase_user_id` aplicada.
 */
describe('persistencia Supabase (PostgreSQL embebido)', () => {
  it('crea un usuario de Supabase con perfil, stats a cero y desbloqueos iniciales', async () => {
    const prisma = prismaModule.getPrisma();
    const userId = await usersModule.upsertSupabaseUser({
      supabaseUserId: 'supabase-it-create',
      email: 'supabase-it-create@example.test',
      displayName: 'Supabase Creado',
      avatarUrl: 'https://example.test/supabase-create.png',
      googleSub: 'google-it-create',
    });

    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { profile: true, stats: true },
    });
    expect(user).not.toBeNull();
    expect(user).toMatchObject({
      email: 'supabase-it-create@example.test',
      supabaseUserId: 'supabase-it-create',
      googleSub: 'google-it-create',
    });
    expect(user?.profile).toMatchObject({
      displayName: 'Supabase Creado',
      avatarUrl: 'https://example.test/supabase-create.png',
    });
    expect(user?.stats).toMatchObject({
      wins: 0,
      losses: 0,
      draws: 0,
      abandoned: 0,
      matchesPlayed: 0,
    });

    const initialIds = getUnlockedCharacterIds(0);
    expect(await prisma.unlockedCharacter.count({ where: { userId } })).toBe(initialIds.length);

    const me = await usersModule.findMe(userId);
    expect(me).toMatchObject({
      user: { id: userId, displayName: 'Supabase Creado', email: 'supabase-it-create@example.test' },
      stats: { wins: 0, losses: 0, draws: 0, matchesPlayed: 0 },
    });
    expect([...(me?.unlockedCharacterIds ?? [])].sort()).toEqual([...initialIds].sort());
  });

  it('no duplica usuario, perfil ni stats al repetir el mismo supabaseUserId', async () => {
    const prisma = prismaModule.getPrisma();
    const base = {
      supabaseUserId: 'supabase-it-repeat',
      email: 'supabase-it-repeat@example.test',
      avatarUrl: null,
      googleSub: 'google-it-repeat',
    };
    const first = await usersModule.upsertSupabaseUser({ ...base, displayName: 'Primera vez' });
    const second = await usersModule.upsertSupabaseUser({ ...base, displayName: 'Segunda vez' });

    expect(second).toBe(first);
    expect(await prisma.user.count({ where: { supabaseUserId: base.supabaseUserId } })).toBe(1);
    expect(await prisma.user.count({ where: { email: base.email } })).toBe(1);
    expect(await prisma.profile.count({ where: { userId: first } })).toBe(1);
    expect(await prisma.playerStats.count({ where: { userId: first } })).toBe(1);

    const profile = await prisma.profile.findUnique({ where: { userId: first } });
    expect(profile?.displayName).toBe('Segunda vez');
    expect(await prisma.unlockedCharacter.count({ where: { userId: first } })).toBe(
      getUnlockedCharacterIds(0).length,
    );
  });

  it('recupera por email sin duplicar y conserva el supabaseUserId ya vinculado', async () => {
    const prisma = prismaModule.getPrisma();
    const email = 'supabase-it-email@example.test';
    const original = await usersModule.upsertSupabaseUser({
      supabaseUserId: 'supabase-it-email-old',
      email,
      displayName: 'Original email',
      avatarUrl: null,
      googleSub: 'google-it-email',
    });

    const recovered = await usersModule.upsertSupabaseUser({
      supabaseUserId: 'supabase-it-email-new',
      email,
      displayName: 'Recuperado email',
      avatarUrl: 'https://example.test/recovered-email.png',
      googleSub: null,
    });

    expect(recovered).toBe(original);
    expect(await prisma.user.count({ where: { email } })).toBe(1);

    const user = await prisma.user.findUnique({ where: { id: original }, include: { profile: true } });
    // Comportamiento real y documentado: un supabaseUserId ya vinculado NO se reemplaza;
    // se reutiliza la cuenta y se actualiza el perfil.
    expect(user?.supabaseUserId).toBe('supabase-it-email-old');
    expect(user?.profile).toMatchObject({
      displayName: 'Recuperado email',
      avatarUrl: 'https://example.test/recovered-email.png',
    });
  });

  it('recupera por googleSub aunque cambie el email y conserva la cuenta', async () => {
    const prisma = prismaModule.getPrisma();
    const original = await usersModule.upsertSupabaseUser({
      supabaseUserId: 'supabase-it-sub-old',
      email: 'supabase-it-sub-old@example.test',
      displayName: 'Original sub',
      avatarUrl: null,
      googleSub: 'google-it-sub',
    });

    const recovered = await usersModule.upsertSupabaseUser({
      supabaseUserId: 'supabase-it-sub-new',
      email: 'supabase-it-sub-new@example.test',
      displayName: 'Recuperado sub',
      avatarUrl: null,
      googleSub: 'google-it-sub',
    });

    expect(recovered).toBe(original);
    expect(await prisma.user.count({ where: { googleSub: 'google-it-sub' } })).toBe(1);

    const user = await prisma.user.findUnique({ where: { id: original }, include: { profile: true } });
    // El email existente se conserva para no romper el UNIQUE ni apropiarse de otra cuenta.
    expect(user?.email).toBe('supabase-it-sub-old@example.test');
    expect(user?.supabaseUserId).toBe('supabase-it-sub-old');
    expect(user?.profile?.displayName).toBe('Recuperado sub');
  });

  /*
   * Última prueba del archivo: vacía el catálogo para comprobar que la creación de
   * un usuario por Supabase lo siembra antes de crear sus desbloqueos. Es el mismo
   * camino que usa requireAuth con `Authorization: Bearer` (no pasa por la ruta).
   * Se ejecuta al final porque elimina las partidas/desbloqueos de las pruebas previas.
   */
  it('crea desbloqueos con el catálogo vacío porque la creación lo siembra', async () => {
    const prisma = prismaModule.getPrisma();
    await prisma.matchResult.deleteMany();
    await prisma.matchParticipant.deleteMany();
    await prisma.match.deleteMany();
    await prisma.unlockedCharacter.deleteMany();
    await prisma.character.deleteMany();
    expect(await prisma.character.count()).toBe(0);

    const userId = await usersModule.upsertSupabaseUser({
      supabaseUserId: 'supabase-it-empty-catalog',
      email: 'supabase-it-empty-catalog@example.test',
      displayName: 'Catálogo vacío',
      avatarUrl: null,
      googleSub: 'google-it-empty-catalog',
    });

    const initialIds = getUnlockedCharacterIds(0);
    expect(await prisma.character.count()).toBe(12);
    expect(await prisma.unlockedCharacter.count({ where: { userId } })).toBe(initialIds.length);

    const me = await usersModule.findMe(userId);
    expect(me?.user.displayName).toBe('Catálogo vacío');
    expect([...(me?.unlockedCharacterIds ?? [])].sort()).toEqual([...initialIds].sort());
  });
});
