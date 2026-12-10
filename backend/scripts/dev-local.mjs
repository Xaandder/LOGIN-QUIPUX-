import { execSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { networkInterfaces, tmpdir, userInfo } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import EmbeddedPostgres from 'embedded-postgres';

/*
 * Desarrollo local sin depender de la contraseña de la base de Supabase.
 * Supabase sigue gestionando Google OAuth; este PostgreSQL solo guarda
 * usuarios, perfiles, estadísticas y partidas.
 *
 * Uso: npm run dev:local (desde backend) o npm run dev:backend:local (raíz).
 */

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env['DEV_DB_PORT'] ?? 5433);
const database = 'one_piece_battle_arena';
const databaseDir =
  process.env['DEV_DB_DIR'] ?? path.join(tmpdir(), `obp-dev-postgres-${userInfo().username.toLowerCase()}`);
const databaseUrl = `postgresql://postgres:postgres@127.0.0.1:${port}/${database}?schema=public`;

function lanOrigins() {
  const origins = new Set(['http://localhost:4200', 'http://127.0.0.1:4200']);
  for (const entries of Object.values(networkInterfaces())) {
    for (const entry of entries ?? []) {
      if (entry.family === 'IPv4' && !entry.internal) {
        origins.add(`http://${entry.address}:4200`);
      }
    }
  }
  const configured = (process.env['CORS_ORIGIN'] ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  for (const origin of configured) {
    origins.add(origin);
  }
  return [...origins].join(',');
}

const corsOrigin = lanOrigins();

const postgres = new EmbeddedPostgres({
  databaseDir,
  user: 'postgres',
  password: 'postgres',
  port,
  persistent: true,
  autoRehydrateSymlinks: true,
  initdbFlags: ['--locale=C'],
  postgresFlags: ['--lc-messages=C'],
  onLog: (message) => console.log(`[dev-db] ${String(message).trim()}`),
  onError: (error) => console.error('[dev-db]', error),
});

if (!existsSync(path.join(databaseDir, 'PG_VERSION'))) {
  await postgres.initialise();
}

await postgres.start();

try {
  await postgres.createDatabase(database);
} catch {
  // La base ya existe en la siguiente ejecución.
}

console.log(`[dev-db] PostgreSQL local listo en ${databaseUrl}`);
console.log(`[dev-db] orígenes frontend permitidos: ${corsOrigin}`);
console.log('[dev-db] aplicando migraciones…');
execSync('npx prisma migrate deploy', {
  cwd: backendRoot,
  env: { ...process.env, DATABASE_URL: databaseUrl },
  stdio: 'inherit',
  timeout: 120_000,
});

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const server = spawn(npm, ['run', 'dev'], {
  cwd: backendRoot,
  env: { ...process.env, DATABASE_URL: databaseUrl, CORS_ORIGIN: corsOrigin },
  stdio: 'inherit',
  shell: process.platform === 'win32',
});

let stopping = false;
async function shutdown(signal) {
  if (stopping) {
    return;
  }
  stopping = true;
  console.log(`\n[dev-local] ${signal}: cerrando backend y PostgreSQL…`);
  server.kill();
  try {
    await postgres.stop();
  } finally {
    process.exit(0);
  }
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
server.on('exit', (code) => {
  if (!stopping) {
    void postgres.stop().finally(() => process.exit(code ?? 0));
  }
});
