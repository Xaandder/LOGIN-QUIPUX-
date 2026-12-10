import { afterEach, describe, expect, it } from 'vitest';
import { createServer, type Server } from 'node:http';
import { io, type Socket } from 'socket.io-client';
import { listCharacters, type Ack, type BattleSnapshot, type RoomSessionResult, type RoomView } from '@obp/shared';
import { createRealtimeServer, type RealtimeHandle } from './server.js';
import type { RealtimeDeps } from './types.js';

interface RoomAck {
  room: RoomView;
}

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

async function startServer(reconnectGraceMs = 60_000): Promise<string> {
  const httpServer: Server = createServer();
  const handle = createRealtimeServer(httpServer, { corsOrigins: ['http://localhost:4200'], reconnectGraceMs }, deps);
  handles.push(handle);
  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  const address = httpServer.address();
  if (!address || typeof address === 'string') {
    throw new Error('Sin puerto para las pruebas.');
  }
  return `http://127.0.0.1:${address.port}`;
}

async function connect(
  url: string,
  mode: 'wifi' | 'online',
  userId?: string,
): Promise<Socket> {
  const socket = io(url, {
    transports: ['websocket'],
    forceNew: true,
    reconnection: false,
    auth: { mode },
    extraHeaders: userId ? { cookie: `obp_session=${userId}` } : {},
  });
  sockets.push(socket);
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Tiempo de conexión agotado.')), 5000);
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
    const timer = setTimeout(() => reject(new Error(`Sin ack para ${event}.`)), 5000);
    socket.emit(event, ...args, (response: Ack<T>) => {
      clearTimeout(timer);
      resolve(response);
    });
  });
}

function waitFor<T>(socket: Socket, event: string, predicate: (value: T) => boolean = () => true): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, listener);
      reject(new Error(`Tiempo de espera agotado para ${event}.`));
    }, 5000);
    const listener = (value: T): void => {
      if (!predicate(value)) {
        return;
      }
      clearTimeout(timer);
      socket.off(event, listener);
      resolve(value);
    };
    socket.on(event, listener);
  });
}

async function startWifiBattle(url: string): Promise<{
  host: Socket;
  guest: Socket;
  hostSnapshot: BattleSnapshot;
  guestSnapshot: BattleSnapshot;
}> {
  const host = await connect(url, 'wifi');
  const guest = await connect(url, 'wifi');
  const created = await emitAck<RoomSessionResult>(host, 'room:create', {
    mode: 'wifi',
    characterId: 'monkey-d-luffy',
    name: 'Luffy',
  });
  if (!created.ok) {
    throw new Error(`No se pudo crear la sala: ${created.error.code}`);
  }
  const joined = await emitAck<RoomSessionResult>(guest, 'room:join', {
    code: created.data.room.code,
    characterId: 'roronoa-zoro',
    name: 'Zoro',
  });
  if (!joined.ok) {
    throw new Error(`No se pudo unir: ${joined.error.code}`);
  }
  await emitAck<{ room: RoomView }>(host, 'room:select-character', { characterId: 'monkey-d-luffy' });
  await emitAck<{ room: RoomView }>(guest, 'room:select-character', { characterId: 'roronoa-zoro' });
  await emitAck<{ room: RoomView }>(host, 'room:ready', { ready: true });
  await emitAck<{ room: RoomView }>(guest, 'room:ready', { ready: true });

  const hostBattle = waitFor<BattleSnapshot>(host, 'battle:state');
  const guestBattle = waitFor<BattleSnapshot>(guest, 'battle:state');
  const started = await emitAck<{ room: RoomView }>(host, 'room:start');
  if (!started.ok) {
    throw new Error(`No se pudo iniciar: ${started.error.code}`);
  }
  return {
    host,
    guest,
    hostSnapshot: await hostBattle,
    guestSnapshot: await guestBattle,
  };
}

afterEach(async () => {
  for (const socket of sockets.splice(0)) {
    socket.disconnect();
  }
  for (const handle of handles.splice(0)) {
    await handle.dispose();
  }
});

describe('Socket.IO: salas Wi-Fi', () => {
  it('crea la sala, une al rival y comienza la batalla', async () => {
    const url = await startServer();
    const host = await connect(url, 'wifi');
    const guest = await connect(url, 'wifi');
    const created = await emitAck<RoomSessionResult>(host, 'room:create', {
      mode: 'wifi',
      characterId: 'monkey-d-luffy',
      name: 'Luffy',
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    expect(created.data.room.code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect(created.data.room.mySeat).toBe(0);
    expect(created.data.sessionToken.length).toBeGreaterThan(20);

    const joined = await emitAck<RoomSessionResult>(guest, 'room:join', {
      code: created.data.room.code,
      characterId: 'roronoa-zoro',
      name: 'Zoro',
    });
    expect(joined.ok).toBe(true);
    if (!joined.ok) return;
    expect(joined.data.room.status).toBe('selecting');
    expect(joined.data.room.mySeat).toBe(1);

    await emitAck(host, 'room:ready', { ready: true });
    await emitAck(guest, 'room:ready', { ready: true });
    const battlePromise = waitFor<BattleSnapshot>(guest, 'battle:state');
    const started = await emitAck<{ room: RoomView }>(host, 'room:start');
    expect(started.ok).toBe(true);
    const snapshot = await battlePromise;
    expect(snapshot.battle.status).toBe('active');
    expect(snapshot.mySeat).toBe(1);
    expect(snapshot.battle.fighters[0]?.characterId).toBe('monkey-d-luffy');
    expect(snapshot.battle.fighters[1]?.characterId).toBe('roronoa-zoro');
  });

  it('rechaza códigos de sala con formato inválido', async () => {
    const url = await startServer();
    const client = await connect(url, 'wifi');
    const result = await emitAck(client, 'room:join', {
      code: 'MAL',
      characterId: 'monkey-d-luffy',
    });
    expect(result).toMatchObject({ ok: false, error: { code: 'INVALID_PAYLOAD' } });
  });

  it('valida que la acción sea del asiento activo', async () => {
    const url = await startServer();
    const { host, guest, hostSnapshot } = await startWifiBattle(url);
    const activeSocket = hostSnapshot.battle.activeSeat === 0 ? host : guest;
    const waitingSocket = hostSnapshot.battle.activeSeat === 0 ? guest : host;

    const wrong = await emitAck(waitingSocket, 'battle:action', { type: 'basic' });
    expect(wrong).toMatchObject({ ok: false, error: { code: 'NOT_YOUR_TURN' } });

    const statePromise = waitFor<BattleSnapshot>(waitingSocket, 'battle:state');
    const correct = await emitAck(activeSocket, 'battle:action', { type: 'basic' });
    expect(correct.ok).toBe(true);
    const next = await statePromise;
    expect(next.battle.log.length).toBeGreaterThan(hostSnapshot.battle.log.length);
  });

  it('aplica el límite de frecuencia a battle:action', async () => {
    const url = await startServer();
    const { host, hostSnapshot, guest } = await startWifiBattle(url);
    const activeSocket = hostSnapshot.battle.activeSeat === 0 ? host : guest;
    let last: Ack<Record<string, never>> | null = null;
    for (let index = 0; index < 6; index += 1) {
      last = await emitAck<Record<string, never>>(activeSocket, 'battle:action', { type: 'basic' });
    }
    expect(last).toMatchObject({ ok: false, error: { code: 'RATE_LIMITED' } });
  });

  it('declara abandono si el jugador no vuelve antes del tiempo de gracia', async () => {
    const url = await startServer(100);
    const { host, guest } = await startWifiBattle(url);
    const battleEnded = waitFor<BattleSnapshot>(host, 'battle:state', (snapshot) => snapshot.battle.status === 'finished');
    guest.disconnect();
    const snapshot = await battleEnded;
    expect(snapshot.battle.status).toBe('finished');
    expect(snapshot.battle.log.at(-1)).toMatchObject({ type: 'battle_ended', reason: 'disconnect' });
  });
});

describe('Socket.IO: online y emparejamiento', () => {
  it('rechaza el modo online sin sesión', async () => {
    const url = await startServer();
    const socket = io(url, {
      transports: ['websocket'],
      forceNew: true,
      reconnection: false,
      auth: { mode: 'online' },
    });
    sockets.push(socket);
    const error = await new Promise<Error>((resolve) => socket.once('connect_error', resolve));
    expect(error.message).toBe('AUTH_REQUIRED');
  });

  it('empareja a dos jugadores y crea la sala', async () => {
    const url = await startServer();
    const first = await connect(url, 'online', 'user-a');
    const second = await connect(url, 'online', 'user-b');

    const firstMatched = waitFor<{ status: string; code?: string }>(first, 'matchmaking:status', (data) => data.status === 'matched');
    const firstRoom = waitFor<RoomView>(first, 'room:state', (room) => room.players.length === 2);
    const firstSearch = await emitAck<{ status: string }>(first, 'matchmaking:join', {
      characterId: 'monkey-d-luffy',
    });
    expect(firstSearch).toMatchObject({ ok: true, data: { status: 'searching' } });

    const secondMatched = waitFor<{ status: string; code?: string }>(second, 'matchmaking:status', (data) => data.status === 'matched');
    const secondSearch = await emitAck<{ status: string }>(second, 'matchmaking:join', {
      characterId: 'trafalgar-law',
    });
    expect(secondSearch).toMatchObject({ ok: true, data: { status: 'matched' } });

    const [firstEvent, secondEvent] = await Promise.all([firstMatched, secondMatched]);
    expect(firstEvent.code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect(secondEvent.code).toBe(firstEvent.code);

    const state = await firstRoom;
    expect(state.code).toBe(firstEvent.code);
    expect(state.status).toBe('selecting');
    expect(state.players).toHaveLength(2);
  });

  it('cancela la búsqueda de partida', async () => {
    const url = await startServer();
    const player = await connect(url, 'online', 'user-c');
    await emitAck(player, 'matchmaking:join', { characterId: 'monkey-d-luffy' });
    const cancelled = waitFor<{ status: string }>(player, 'matchmaking:status', (data) => data.status === 'idle');
    const result = await emitAck(player, 'matchmaking:cancel');
    expect(result.ok).toBe(true);
    expect(await cancelled).toEqual({ status: 'idle' });
  });
});
