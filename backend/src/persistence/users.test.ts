import { beforeEach, describe, expect, it, vi } from 'vitest';

/*
 * Doble de Prisma en memoria: valida la lógica de búsqueda/creación de
 * `upsertSupabaseUser` sin PostgreSQL. Aplica las mismas claves únicas
 * (email, googleSub, supabaseUserId) y conserva los stats existentes.
 */
const fake = vi.hoisted(() => {
  interface FakeProfile {
    displayName: string;
    avatarUrl: string | null;
  }
  interface FakeStats {
    wins: number;
    losses: number;
    draws: number;
    abandoned: number;
    matchesPlayed: number;
  }
  interface FakeUser {
    id: string;
    googleSub: string;
    supabaseUserId: string | null;
    email: string;
    profile: FakeProfile | null;
    stats: FakeStats | null;
  }

  const users: FakeUser[] = [];
  let nextId = 1;

  function uniqueError(): Error {
    return Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
  }
  function findById(id: string): FakeUser | undefined {
    return users.find((user) => user.id === id);
  }
  function emptyStats(): FakeStats {
    return { wins: 0, losses: 0, draws: 0, abandoned: 0, matchesPlayed: 0 };
  }

  const prisma = {
    user: {
      async findUnique(args: { where: Record<string, unknown> }) {
        const where = args.where;
        let found: FakeUser | undefined;
        if (typeof where['supabaseUserId'] === 'string') {
          found = users.find((user) => user.supabaseUserId === where['supabaseUserId']);
        } else if (typeof where['email'] === 'string') {
          found = users.find((user) => user.email === where['email']);
        } else if (typeof where['googleSub'] === 'string') {
          found = users.find((user) => user.googleSub === where['googleSub']);
        } else if (typeof where['id'] === 'string') {
          found = findById(where['id']);
        }
        return found ? { id: found.id, supabaseUserId: found.supabaseUserId } : null;
      },
      async update(args: { where: { id: string }; data: Record<string, any> }) {
        const user = findById(args.where.id);
        if (!user) {
          throw Object.assign(new Error('Record not found'), { code: 'P2025' });
        }
        const data = args.data;
        if (typeof data['supabaseUserId'] === 'string' && data['supabaseUserId'] !== user.supabaseUserId) {
          if (users.some((other) => other.id !== user.id && other.supabaseUserId === data['supabaseUserId'])) {
            throw uniqueError();
          }
          user.supabaseUserId = data['supabaseUserId'];
        }
        const profile = data['profile']?.upsert;
        if (profile) {
          user.profile = profile.update ?? profile.create;
        }
        if (data['stats']) {
          user.stats ??= emptyStats();
        }
        return { id: user.id };
      },
      async create(args: { data: Record<string, any> }) {
        const data = args.data;
        if (users.some((user) => user.email === data['email'])) {
          throw uniqueError();
        }
        if (users.some((user) => user.googleSub === data['googleSub'])) {
          throw uniqueError();
        }
        if (
          typeof data['supabaseUserId'] === 'string' &&
          users.some((user) => user.supabaseUserId === data['supabaseUserId'])
        ) {
          throw uniqueError();
        }
        const user: FakeUser = {
          id: `user-${nextId++}`,
          googleSub: data['googleSub'],
          supabaseUserId: data['supabaseUserId'] ?? null,
          email: data['email'],
          profile: data['profile']?.create ?? null,
          stats: data['stats'] ? emptyStats() : null,
        };
        users.push(user);
        return { id: user.id };
      },
    },
  };

  return {
    users,
    prisma,
    reset() {
      users.length = 0;
      nextId = 1;
    },
  };
});

vi.mock('../db.js', () => ({ getPrisma: () => fake.prisma }));
vi.mock('./progression.js', () => ({
  seedCharacterCatalog: vi.fn(async () => 12),
  syncUnlockedCharacters: vi.fn(async () => []),
  getUnlockedCharacterIdsForUser: vi.fn(async () => []),
}));

import { upsertSupabaseUser } from './users.js';
import { seedCharacterCatalog, syncUnlockedCharacters } from './progression.js';

const syncMock = vi.mocked(syncUnlockedCharacters);
const seedMock = vi.mocked(seedCharacterCatalog);

const INPUT = {
  supabaseUserId: 'supa-1',
  email: 'luffy@example.test',
  displayName: 'Luffy',
  avatarUrl: 'https://example.test/luffy.png',
  googleSub: 'google-1' as string | null,
};

function seedUser(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  const user = {
    id: 'user-existing',
    googleSub: 'google-old',
    supabaseUserId: null,
    email: 'old@example.test',
    profile: { displayName: 'Old', avatarUrl: null },
    stats: { wins: 5, losses: 1, draws: 0, abandoned: 0, matchesPlayed: 6 },
    ...overrides,
  };
  fake.users.push(user as never);
  return user;
}

beforeEach(() => {
  fake.reset();
  syncMock.mockClear();
  seedMock.mockClear();
});

describe('upsertSupabaseUser', () => {
  it('crea un usuario nuevo con perfil, stats y el googleSub recibido', async () => {
    const id = await upsertSupabaseUser(INPUT);

    expect(id).toBe('user-1');
    expect(fake.users).toHaveLength(1);
    expect(fake.users[0]).toMatchObject({
      id,
      googleSub: 'google-1',
      supabaseUserId: 'supa-1',
      email: 'luffy@example.test',
    });
    expect(fake.users[0]?.profile).toEqual({
      displayName: 'Luffy',
      avatarUrl: 'https://example.test/luffy.png',
    });
    expect(fake.users[0]?.stats).toEqual({ wins: 0, losses: 0, draws: 0, abandoned: 0, matchesPlayed: 0 });
    expect(syncMock).toHaveBeenCalledWith(id);
    expect(seedMock).toHaveBeenCalledOnce();
  });

  it('siembra el catálogo solo al crear un usuario, no al recuperarlo', async () => {
    await upsertSupabaseUser(INPUT);
    expect(seedMock).toHaveBeenCalledOnce();

    // Segunda llamada: encuentra la cuenta existente y no vuelve a sembrar.
    await upsertSupabaseUser({ ...INPUT, displayName: 'Luffy actualizado' });
    expect(seedMock).toHaveBeenCalledOnce();
  });

  it('usa un googleSub marcador estable cuando Supabase no aporta el sub de Google', async () => {
    await upsertSupabaseUser({ ...INPUT, googleSub: null });
    expect(fake.users[0]?.googleSub).toBe('supabase:supa-1');
  });

  it('recupera por email, vincula Supabase y conserva stats y googleSub originales', async () => {
    seedUser({ email: INPUT.email, stats: { wins: 7, losses: 2, draws: 1, abandoned: 0, matchesPlayed: 10 } });

    const id = await upsertSupabaseUser({ ...INPUT, googleSub: 'google-distinto' });

    expect(id).toBe('user-existing');
    expect(fake.users).toHaveLength(1);
    expect(fake.users[0]).toMatchObject({
      id: 'user-existing',
      supabaseUserId: 'supa-1',
      googleSub: 'google-old',
      email: INPUT.email,
    });
    expect(fake.users[0]?.stats).toMatchObject({ wins: 7, losses: 2, draws: 1, matchesPlayed: 10 });
    expect(fake.users[0]?.profile?.displayName).toBe('Luffy');
    expect(syncMock).toHaveBeenCalledWith('user-existing');
    expect(seedMock).not.toHaveBeenCalled();
  });

  it('recupera por googleSub cuando el email cambió y no pisa el email existente', async () => {
    seedUser({ email: 'antiguo@example.test', googleSub: 'google-1' });

    const id = await upsertSupabaseUser({ ...INPUT, email: 'nuevo@example.test', googleSub: 'google-1' });

    expect(id).toBe('user-existing');
    expect(fake.users).toHaveLength(1);
    expect(fake.users[0]).toMatchObject({
      supabaseUserId: 'supa-1',
      googleSub: 'google-1',
      email: 'antiguo@example.test',
    });
  });

  it('no duplica la cuenta si el mismo usuario inicia sesión dos veces', async () => {
    const first = await upsertSupabaseUser(INPUT);
    const second = await upsertSupabaseUser({ ...INPUT, displayName: 'Luffy actualizado' });

    expect(second).toBe(first);
    expect(fake.users).toHaveLength(1);
    expect(fake.users[0]?.profile?.displayName).toBe('Luffy actualizado');
    expect(syncMock).toHaveBeenCalledTimes(2);
  });

  it('conserva el supabaseUserId existente si el email ya estaba vinculado a otra identidad', async () => {
    seedUser({ email: INPUT.email, supabaseUserId: 'supa-anterior', googleSub: 'google-old' });

    const id = await upsertSupabaseUser({ ...INPUT, supabaseUserId: 'supa-nueva' });

    expect(id).toBe('user-existing');
    expect(fake.users).toHaveLength(1);
    expect(fake.users[0]?.supabaseUserId).toBe('supa-anterior');
    expect(fake.users[0]?.profile?.displayName).toBe('Luffy');
  });

  it('no reinicia el progreso al volver a entrar', async () => {
    const seeded = seedUser({
      email: INPUT.email,
      stats: { wins: 12, losses: 3, draws: 2, abandoned: 1, matchesPlayed: 18 },
    });
    await upsertSupabaseUser(INPUT);
    expect(fake.users[0]?.id).toBe(seeded['id']);
    expect(fake.users[0]?.stats).toEqual({
      wins: 12,
      losses: 3,
      draws: 2,
      abandoned: 1,
      matchesPlayed: 18,
    });
  });
});
