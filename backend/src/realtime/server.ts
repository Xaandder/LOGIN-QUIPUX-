import type { Server as HttpServer } from 'node:http';
import type { ClientToServerEvents, ServerToClientEvents } from '@obp/shared';
import { Server } from 'socket.io';
import { summarizeError } from './errors.js';
import { registerSocketHandlers } from './handlers.js';
import { RealtimeService } from './service.js';
import type { InterServerEvents, RealtimeDeps, RealtimeOptions, RealtimeServer, SocketData } from './types.js';

/** El frontend servido desde el mismo host que el backend (p. ej. en Netlify) siempre es de confianza. */
function isSameOrigin(origin: string, host: string | undefined): boolean {
  if (!host) {
    return false;
  }
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export const DEFAULT_RECONNECT_GRACE_MS = 60_000;
/** Tamaño máximo de un mensaje entrante (32 KB). El mayor mensaje legítimo ronda el centenar de bytes. */
export const MAX_MESSAGE_BYTES = 32 * 1024;

export interface RealtimeHandle {
  io: RealtimeServer;
  /** Cancela temporizadores de gracia y cierra Socket.IO y el servidor HTTP. */
  dispose(): Promise<void>;
}

/**
 * Crea el servidor Socket.IO con sus dependencias inyectadas. `index.ts` usa
 * `initRealtime`, que aplica las dependencias reales; las pruebas usan dobles.
 */
export function createRealtimeServer(
  httpServer: HttpServer,
  options: RealtimeOptions,
  deps: RealtimeDeps,
): RealtimeHandle {
  const allowedOrigins = new Set(options.corsOrigins);
  const io: RealtimeServer = new Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>(
    httpServer,
    {
      cors: {
        origin: options.corsOrigins,
        credentials: true,
      },
      // Mensajes de juego de unos cientos de bytes. Un tope bajo evita que un cliente agote memoria
      // con payloads enormes antes de llegar a la validación (el valor por defecto es 1 MB).
      maxHttpBufferSize: MAX_MESSAGE_BYTES,
      // `cors` solo añade cabeceras que el navegador aplica a las peticiones de polling; no
      // bloquea el upgrade a WebSocket. Con `allowRequest` se rechaza cualquier handshake o
      // upgrade cuyo Origin no esté permitido. Sin cabecera Origin (clientes no navegador) se permite.
      allowRequest: (req, callback) => {
        const origin = req.headers.origin;
        callback(null, origin === undefined || allowedOrigins.has(origin) || isSameOrigin(origin, req.headers.host));
      },
    },
  );
  const service = new RealtimeService(io, deps, options.reconnectGraceMs ?? DEFAULT_RECONNECT_GRACE_MS);

  // Identidad en el handshake. El modo online exige sesión; Wi-Fi no requiere cuenta.
  io.use((socket, next) => {
    let userId: string | null = null;
    try {
      userId = deps.getSessionUserId(socket.handshake.headers.cookie);
    } catch (error) {
      console.error('[realtime] no se pudo validar la sesión del handshake:', summarizeError(error));
    }
    const auth: unknown = socket.handshake.auth;
    const mode = typeof auth === 'object' && auth !== null ? (auth as Record<string, unknown>).mode : undefined;
    if (mode === 'online' && userId === null) {
      next(new Error('AUTH_REQUIRED'));
      return;
    }
    socket.data.userId = userId;
    socket.data.roomCode = null;
    next();
  });

  io.on('connection', (socket) => {
    socket.emit('server:welcome', {
      socketId: socket.id,
      message: 'Conexión Socket.IO establecida con One Piece: Battle Arena',
    });
    registerSocketHandlers(socket, service);
    socket.on('disconnect', () => {
      service.handleDisconnect(socket);
    });
  });

  return {
    io,
    dispose: async () => {
      service.dispose();
      await io.close();
    },
  };
}
