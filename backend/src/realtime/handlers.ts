import type { Ack, GameError } from '@obp/shared';
import { toGameError } from './errors.js';
import type { RealtimeService } from './service.js';
import type { RealtimeSocket } from './types.js';

/**
 * Ejecuta una acción y responde siempre con ack ok/error. Si falla, también emite
 * error:game al socket que la pidió.
 */
async function respond<T>(
  socket: RealtimeSocket,
  ack: ((res: Ack<T>) => void) | undefined,
  action: () => T | Promise<T>,
): Promise<void> {
  let response: Ack<T>;
  try {
    response = { ok: true, data: await action() };
  } catch (error) {
    const gameError: GameError = toGameError(error);
    socket.emit('error:game', gameError);
    response = { ok: false, error: gameError };
  }
  if (typeof ack === 'function') {
    ack(response);
  }
}

/** Enlaza los eventos `dominio:accion` del contrato con el servicio. */
export function registerSocketHandlers(socket: RealtimeSocket, service: RealtimeService): void {
  socket.on('room:create', (payload, ack) => {
    void respond(socket, ack, () => service.createRoom(socket, payload));
  });
  socket.on('room:join', (payload, ack) => {
    void respond(socket, ack, () => service.joinRoom(socket, payload));
  });
  socket.on('room:rejoin', (payload, ack) => {
    void respond(socket, ack, () => service.rejoinRoom(socket, payload));
  });
  socket.on('room:select-character', (payload, ack) => {
    void respond(socket, ack, () => service.selectCharacter(socket, payload));
  });
  socket.on('room:ready', (payload, ack) => {
    void respond(socket, ack, () => service.setReady(socket, payload));
  });
  socket.on('room:start', (ack) => {
    void respond(socket, ack, () => service.startBattle(socket));
  });
  socket.on('room:leave', (ack) => {
    void respond(socket, ack, () => service.leaveRoom(socket));
  });
  socket.on('battle:action', (payload, ack) => {
    void respond(socket, ack, () => service.battleAction(socket, payload));
  });
  socket.on('matchmaking:join', (payload, ack) => {
    void respond(socket, ack, () => service.joinMatchmaking(socket, payload));
  });
  socket.on('matchmaking:cancel', (ack) => {
    void respond(socket, ack, () => service.cancelMatchmaking(socket));
  });
}
