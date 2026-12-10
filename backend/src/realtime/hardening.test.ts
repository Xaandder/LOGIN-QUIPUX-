import { afterEach, describe, expect, it, vi } from 'vitest';
import { createServer, type Server } from 'node:http';
import { io, type Socket } from 'socket.io-client';
import { listCharacters, type Ack, type RoomSessionResult } from '@obp/shared';
import { RealtimeError, toGameError } from './errors.js';
import { createRealtimeServer, MAX_MESSAGE_BYTES, type RealtimeHandle } from './server.js';
import type { RealtimeDeps } from './types.js';

/**
 * Regresiones de endurecimiento en vivo: límites de frecuencia de entrada a salas, tope de
 * tamaño de mensaje en el transporte y logs sin pila.
 */

const sockets: Socket[] = [];
const handles: RealtimeHandle[] = [];

const deps: RealtimeDeps = {
  getSessionUserId(cookieHeader) {
    const match = /obp_session=([^;]+)/.exec(cookieHeader ?? '');
    return match?.[1] ?? null;
  },
  async getUnlockedCharacterIdsForUser() {
    return listCharacters().map((character) => character.id);
  },
  async createOnlineMatch() {
    return undefined;
  },
  async finishOnlineMatch() {
    return true;
  },
};

async function startServer(): Promise<string> {
  const httpServer: Server = createServer();
  const handle = createRealtimeServer(httpServer, { corsOrigins: ['http://localhost:4200'] }, deps);
  handles.push(handle);
  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  const address = httpServer.address();
  if (!address || typeof address === 'string') {
    throw new Error('Sin puerto para las pruebas.');
  }
  return `http://127.0.0.1:${address.port}`;
}

async function connect(url: string, mode: 'wifi' | 'online', userId?: string): Promise<Socket> {
  const socket = io(url, {
    transports: ['websocket'],
    forceNew: true,
    reconnection: false,
    auth: { mode },
    extraHeaders: userId ? { cookie: `obp_session=${userId}` } : {},
  });
  sockets.push(socket);
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Tiempo de conexión agotado.')), 5_000);
    socket.once('connect', () => {
      clearTimeout(timer);
      resolve();
    });
    socket.once('connect_error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
  });
  return socket;
}

function emitAck<T>(socket: Socket, event: string, ...args: unknown[]): Promise<Ack<T>> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Sin ack para ${event}.`)), 5_000);
    socket.emit(event, ...args, (response: Ack<T>) => {
      clearTimeout(timer);
      resolve(response);
    });
  });
}

function codeOf<T>(response: Ack<T>): string | null {
  return response.ok ? null : response.error.code;
}

afterEach(async () => {
  for (const socket of sockets.splice(0)) {
    socket.disconnect();
  }
  for (const handle of handles.splice(0)) {
    await handle.dispose();
  }
});

describe('hallazgo 4: límite de frecuencia en las entradas a salas', () => {
  it('room:join admite 10 intentos en 10 s y el undécimo responde RATE_LIMITED', async () => {
    const socket = await connect(await startServer(), 'wifi');
    const codes: (string | null)[] = [];
    for (let i = 0; i < 11; i += 1) {
      codes.push(codeOf(await emitAck(socket, 'room:join', { code: 'ABCDEF', characterId: 'kaido', name: 'x' })));
    }
    expect(codes.slice(0, 10).every((code) => code !== 'RATE_LIMITED')).toBe(true);
    expect(codes[10]).toBe('RATE_LIMITED');
  });

  it('room:rejoin admite 10 intentos en 10 s y el undécimo responde RATE_LIMITED', async () => {
    const socket = await connect(await startServer(), 'wifi');
    const codes: (string | null)[] = [];
    for (let i = 0; i < 11; i += 1) {
      codes.push(codeOf(await emitAck(socket, 'room:rejoin', { code: 'ABCDEF', sessionToken: 'token' })));
    }
    expect(codes.slice(0, 10).every((code) => code !== 'RATE_LIMITED')).toBe(true);
    expect(codes[10]).toBe('RATE_LIMITED');
  });

  it('matchmaking:join admite 10 intentos en 10 s y el undécimo responde RATE_LIMITED', async () => {
    const socket = await connect(await startServer(), 'online', 'user-hardening');
    const codes: (string | null)[] = [];
    for (let i = 0; i < 11; i += 1) {
      codes.push(codeOf(await emitAck(socket, 'matchmaking:join', { characterId: 'monkey-d-luffy' })));
    }
    expect(codes.slice(0, 10).every((code) => code === null)).toBe(true);
    expect(codes[10]).toBe('RATE_LIMITED');
  });
});

describe('hallazgo 8: tope del tamaño de mensaje en el transporte', () => {
  it('el tope es 32 KB', () => {
    expect(MAX_MESSAGE_BYTES).toBe(32 * 1024);
  });

  it('un mensaje de 40 KB corta la conexión del emisor en el transporte', async () => {
    const url = await startServer();
    const attacker = await connect(url, 'wifi');
    const dropped = new Promise<string>((resolve) => attacker.once('disconnect', (reason) => resolve(reason)));
    attacker.emit('room:create', { mode: 'wifi', characterId: 'kaido', name: 'x'.repeat(40 * 1024) });
    await expect(dropped).resolves.toBeTypeOf('string');
  });

  it('los mensajes legítimos del juego caben holgadamente en el tope', async () => {
    const socket = await connect(await startServer(), 'wifi');
    const created = await emitAck<RoomSessionResult>(socket, 'room:create', {
      mode: 'wifi',
      characterId: 'monkey-d-luffy',
      name: 'Luffy',
    });
    expect(created.ok).toBe(true);
    // El mayor mensaje entrante legítimo (room:join con código y token de sesión) mide unos cientos de bytes.
    const largestLegit = JSON.stringify({ code: 'ABCDEF', characterId: 'roronoa-zoro', name: 'Z'.repeat(24) });
    expect(Buffer.byteLength(largestLegit)).toBeLessThan(MAX_MESSAGE_BYTES / 10);
  });
});

describe('hallazgo 12: los logs de errores no incluyen la pila', () => {
  it('toGameError registra solo name y message, nunca el objeto con la pila', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      toGameError(new Error('detalle interno'));

      expect(spy).toHaveBeenCalledWith('[realtime] error no controlado:', 'Error: detalle interno');
      for (const arg of spy.mock.calls.flat()) {
        expect(arg).not.toBeInstanceOf(Error);
      }
    } finally {
      spy.mockRestore();
    }
  });

  it('un RealtimeError no se registra (es un error de juego esperado)', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      toGameError(new RealtimeError('ROOM_NOT_FOUND'));
      expect(spy).not.toHaveBeenCalled();
    } finally {
      spy.mockRestore();
    }
  });
});
