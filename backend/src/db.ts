import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client.js';
import { config } from './config.js';

export class PersistenceUnavailableError extends Error {
  constructor(message = 'La base de datos no está configurada.') {
    super(message);
    this.name = 'PersistenceUnavailableError';
  }
}

let client: PrismaClient | null = null;

/**
 * Cliente Prisma único del proceso. En Prisma 7 el cliente exige un driver adapter;
 * si falta DATABASE_URL no se crea y las funciones de persistencia lanzan
 * PersistenceUnavailableError (el modo Wi-Fi y local siguen funcionando).
 */
export function getPrisma(): PrismaClient {
  if (!config.databaseUrl) {
    throw new PersistenceUnavailableError();
  }
  if (!client) {
    // Netlify cierra las conexiones salientes tras 60 s sin tráfico: se liberan antes.
    const adapter = new PrismaPg({ connectionString: config.databaseUrl, idleTimeoutMillis: 30_000 });
    client = new PrismaClient({ adapter });
  }
  return client;
}

export async function disconnectPrisma(): Promise<void> {
  if (client) {
    await client.$disconnect();
    client = null;
  }
}
