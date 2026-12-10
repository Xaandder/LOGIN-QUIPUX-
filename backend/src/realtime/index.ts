import type { Server as HttpServer } from 'node:http';
import { defaultRealtimeDeps } from './default-deps.js';
import { createRealtimeServer } from './server.js';
import type { RealtimeOptions, RealtimeServer } from './types.js';

export type { RealtimeServer } from './types.js';
export { createRealtimeServer } from './server.js';
export type { RealtimeHandle } from './server.js';

/** Inicializa Socket.IO sobre el servidor HTTP. Lo llama backend/src/index.ts al arrancar. */
export function initRealtime(httpServer: HttpServer, options: { corsOrigins: string[] }): RealtimeServer {
  const realtimeOptions: RealtimeOptions = { corsOrigins: options.corsOrigins };
  return createRealtimeServer(httpServer, realtimeOptions, defaultRealtimeDeps).io;
}
