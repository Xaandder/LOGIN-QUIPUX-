import { describe, expect, it } from 'vitest';
import { getPrisma, PersistenceUnavailableError } from './db.js';

describe('persistencia sin DATABASE_URL', () => {
  it('lanza PersistenceUnavailableError en vez de intentar conectar', () => {
    expect(() => getPrisma()).toThrow(PersistenceUnavailableError);
  });
});
