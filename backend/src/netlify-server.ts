import { createServer } from 'node:http';
import { createApp } from './app.js';
import { config, isPersistenceConfigured } from './config.js';
import { seedCharacterCatalog } from './persistence/progression.js';
import { initRealtime } from './realtime/index.js';

/*
 * Punto de entrada para Netlify Server (lo importa netlify/server/index.mjs).
 * A diferencia de index.ts no llama a listen(): Netlify recibe el http.Server, le envía
 * las peticiones y le entrega los upgrades de WebSocket para Socket.IO.
 */

const httpServer = createServer(createApp());
initRealtime(httpServer, { corsOrigins: [...config.corsOrigins] });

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
  console.warn('[db] sin base de datos: el modo online y el perfil quedan desactivados.');
}

export default httpServer;
