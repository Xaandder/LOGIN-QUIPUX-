import { disconnectPrisma } from '../db.js';
import { seedCharacterCatalog } from '../persistence/progression.js';

async function main(): Promise<void> {
  const count = await seedCharacterCatalog();
  console.log(`Seed completado: ${count} personajes sincronizados.`);
}

main()
  .catch((error) => {
    console.error('Seed fallido:', error instanceof Error ? error.message : 'error');
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectPrisma().catch(() => undefined);
  });
