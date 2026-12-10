import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { createApp } from './app.js';
import { config, isPersistenceConfigured } from './config.js';
import { disconnectPrisma } from './db.js';
import { seedCharacterCatalog } from './persistence/progression.js';
import { initRealtime } from './realtime/index.js';

const httpServer = createServer(createApp());
initRealtime(httpServer, { corsOrigins: [...config.corsOrigins] });

function localNetworkAddresses(): string[] {
  const addresses: string[] = [];
  for (const entries of Object.values(networkInterfaces())) {
    for (const entry of entries ?? []) {
      if (entry.family === 'IPv4' && !entry.internal) {
        addresses.push(entry.address);
      }
    }
  }
  return addresses;
}

async function start(): Promise<void> {
  if (isPersistenceConfigured()) {
    try {
      const count = await seedCharacterCatalog();
      console.log(`[db] catálogo de ${count} personajes sincronizado.`);
    } catch (error) {
      console.error(
        '[db] no se pudo sincronizar el catálogo al arrancar:',
        error instanceof Error ? error.message : 'error',
      );
    }
  } else {
    console.warn('[db] DATABASE_URL no configurada: el modo online y el perfil quedan desactivados.');
  }

  httpServer.listen(config.port, '0.0.0.0', () => {
    console.log(`Backend escuchando en http://localhost:${config.port}`);
    for (const address of localNetworkAddresses()) {
      console.log(`  Wi-Fi: http://${address}:${config.port}`);
    }
    if (!isPersistenceConfigured()) {
      console.warn('PostgreSQL no configurado: solo modo local y Wi-Fi.');
    }
  });
}

async function shutdown(signal: string): Promise<void> {
  console.log(`[server] ${signal}: cerrando…`);
  httpServer.close(() => {
    void disconnectPrisma().finally(() => process.exit(0));
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});
process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});

void start();
