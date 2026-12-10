import { afterEach, describe, expect, it } from 'vitest';
import { createServer, type Server } from 'node:http';
import { io, type Socket } from 'socket.io-client';
import { listCharacters, type Ack, type BattleSnapshot, type RoomSessionResult, type RoomView } from '@obp/shared';
import { createRealtimeServer, type RealtimeHandle } from './server.js';
import type { RealtimeDeps } from './types.js';

/**
 * Pruebas en vivo: servidor real sobre un puerto libre y clientes reales de socket.io-client.
 * Cada prueba cierra sus clientes y su servidor en `afterEach`.
 */

const LAN_ORIGIN = 'http://192.168.1.50:4200';
const DEFAULT_ORIGIN = 'http://localhost:4200';

const sockets: Socket[] = [];
const handles: RealtimeHandle[] = [];
const httpServers: Server[] = [];

const deps: RealtimeDeps = {
  getSessionUserId() {
    return null;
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

interface StartedServer {
  url: string;
}

/** Arranca el servidor real en un puerto libre del sistema (listen(0)). */
async function startServer(options: { corsOrigins?: string[]; reconnectGraceMs?: number } = {}): Promise<StartedServer> {
  const httpServer = createServer();
  httpServers.push(httpServer);
  const handle = createRealtimeServer(
    httpServer,
    {
      corsOrigins: options.corsOrigins ?? [DEFAULT_ORIGIN],
      reconnectGraceMs: options.reconnectGraceMs ?? 60_000,
    },
    deps,
  );
  handles.push(handle);
  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  const address = httpServer.address();
  if (!address || typeof address === 'string') {
    throw new Error('El servidor no tiene puerto.');
  }
  return { url: `http://127.0.0.1:${address.port}` };
}

/** Cliente WebSocket real. Sin reconexión automática: cada prueba controla las reconexiones. */
function newClient(url: string, extraHeaders: Record<string, string> = {}): Socket {
  const socket = io(url, {
    transports: ['websocket'],
    forceNew: true,
    reconnection: false,
    auth: { mode: 'wifi' },
    extraHeaders,
  });
  sockets.push(socket);
  return socket;
}

async function connect(url: string, extraHeaders: Record<string, string> = {}): Promise<Socket> {
  const socket = newClient(url, extraHeaders);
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

function ack<T>(socket: Socket, event: string, ...args: unknown[]): Promise<Ack<T>> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Sin ack para ${event}.`)), 5_000);
    socket.emit(event, ...args, (response: Ack<T>) => {
      clearTimeout(timer);
      resolve(response);
    });
  });
}

/** Espera al primer evento que cumpla el predicado. Se registra antes de provocar el evento. */
function waitFor<T>(socket: Socket, event: string, predicate: (value: T) => boolean = () => true): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, listener);
      reject(new Error(`Tiempo de espera agotado para ${event}.`));
    }, 5_000);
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

function unwrap<T>(response: Ack<T>): T {
  if (!response.ok) {
    throw new Error(`Ack con error: ${response.error.code} (${response.error.message})`);
  }
  return response.data;
}

interface WifiRoom {
  host: Socket;
  guest: Socket;
  code: string;
  guestToken: string;
  hostToken: string;
  url: string;
}

/** Sala Wi-Fi con dos jugadores, personajes elegidos y listos. Todavía sin combate. */
async function readyWifiRoom(options: { reconnectGraceMs?: number } = {}): Promise<WifiRoom> {
  const { url } = await startServer(options);
  const host = await connect(url);
  const guest = await connect(url);

  const created = unwrap(
    await ack<RoomSessionResult>(host, 'room:create', { mode: 'wifi', characterId: 'monkey-d-luffy', name: 'Luffy' }),
  );
  const code = created.room.code;

  const hostSeesGuest = waitFor<RoomView>(host, 'room:state', (room) => room.players.length === 2);
  const joined = unwrap(
    await ack<RoomSessionResult>(guest, 'room:join', { code, characterId: 'roronoa-zoro', name: 'Zoro' }),
  );
  expect((await hostSeesGuest).code).toBe(code);

  unwrap(await ack<{ room: RoomView }>(host, 'room:select-character', { characterId: 'monkey-d-luffy' }));
  unwrap(await ack<{ room: RoomView }>(guest, 'room:select-character', { characterId: 'roronoa-zoro' }));
  unwrap(await ack<{ room: RoomView }>(host, 'room:ready', { ready: true }));
  unwrap(await ack<{ room: RoomView }>(guest, 'room:ready', { ready: true }));

  return {
    host,
    guest,
    code,
    guestToken: joined.sessionToken,
    hostToken: created.sessionToken,
    url,
  };
}

/** Inicia el combate desde el anfitrión y devuelve la primera instantánea de cada jugador. */
async function startBattle(room: Pick<WifiRoom, 'host' | 'guest'>): Promise<{ host: BattleSnapshot; guest: BattleSnapshot }> {
  const hostBattle = waitFor<BattleSnapshot>(room.host, 'battle:state');
  const guestBattle = waitFor<BattleSnapshot>(room.guest, 'battle:state');
  unwrap(await ack<{ room: RoomView }>(room.host, 'room:start'));
  return { host: await hostBattle, guest: await guestBattle };
}

afterEach(async () => {
  for (const socket of sockets.splice(0)) {
    socket.disconnect();
  }
  for (const handle of handles.splice(0)) {
    await handle.dispose();
  }
  for (const httpServer of httpServers.splice(0)) {
    if (httpServer.listening) {
      await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    }
  }
});

describe('Socket.IO en vivo: dos clientes reales', () => {
  it('crea sala, une por código, prepara, inicia y ambos reciben el mismo estado de combate', async () => {
    const { url } = await startServer();
    const host = await connect(url);
    const guest = await connect(url);

    const created = unwrap(
      await ack<RoomSessionResult>(host, 'room:create', { mode: 'wifi', characterId: 'monkey-d-luffy', name: 'Luffy' }),
    );
    expect(created.room.code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect(created.room.mySeat).toBe(0);

    const hostSeesGuest = waitFor<RoomView>(host, 'room:state', (room) => room.players.length === 2);
    const joined = unwrap(
      await ack<RoomSessionResult>(guest, 'room:join', {
        code: created.room.code,
        characterId: 'roronoa-zoro',
        name: 'Zoro',
      }),
    );
    expect(joined.room.mySeat).toBe(1);
    expect(joined.room.status).toBe('selecting');
    expect((await hostSeesGuest).players).toHaveLength(2);

    unwrap(await ack<{ room: RoomView }>(host, 'room:select-character', { characterId: 'monkey-d-luffy' }));
    unwrap(await ack<{ room: RoomView }>(guest, 'room:select-character', { characterId: 'roronoa-zoro' }));
    unwrap(await ack<{ room: RoomView }>(host, 'room:ready', { ready: true }));
    unwrap(await ack<{ room: RoomView }>(guest, 'room:ready', { ready: true }));

    const battles = await startBattle({ host, guest });
    expect(battles.host.mySeat).toBe(0);
    expect(battles.guest.mySeat).toBe(1);
    expect(battles.host.battle.status).toBe('active');
    // El estado público del combate es el mismo para ambos; solo cambian los datos de cada asiento.
    expect(battles.guest.battle).toEqual(battles.host.battle);

    const activeIsHost = battles.host.battle.activeSeat === 0;
    const activeSocket = activeIsHost ? host : guest;
    const otherSocket = activeIsHost ? guest : host;
    const logBefore = battles.host.battle.log.length;

    const activeNext = waitFor<BattleSnapshot>(activeSocket, 'battle:state');
    const otherNext = waitFor<BattleSnapshot>(otherSocket, 'battle:state');
    unwrap(await ack<Record<string, never>>(activeSocket, 'battle:action', { type: 'basic' }));
    const [activeState, otherState] = await Promise.all([activeNext, otherNext]);

    expect(otherState.battle).toEqual(activeState.battle);
    expect(otherState.battle.log.length).toBeGreaterThan(logBefore);
  });

  it('una acción de quien no tiene el turno devuelve NOT_YOUR_TURN y el jugador recibe error:game', async () => {
    const room = await readyWifiRoom();
    const battles = await startBattle(room);
    const waitingSocket = battles.host.battle.activeSeat === 0 ? room.guest : room.host;
    const activeSocket = battles.host.battle.activeSeat === 0 ? room.host : room.guest;
    const logBefore = battles.host.battle.log.length;

    const gameError = waitFor<{ code: string }>(waitingSocket, 'error:game');
    const response = await ack<Record<string, never>>(waitingSocket, 'battle:action', { type: 'basic' });

    expect(response).toMatchObject({ ok: false, error: { code: 'NOT_YOUR_TURN' } });
    expect(await gameError).toMatchObject({ code: 'NOT_YOUR_TURN' });

    // El turno no avanza: el jugador activo sigue pudiendo actuar y la acción válida sí cambia el estado.
    const activeNext = waitFor<BattleSnapshot>(activeSocket, 'battle:state');
    unwrap(await ack<Record<string, never>>(activeSocket, 'battle:action', { type: 'basic' }));
    expect((await activeNext).battle.log.length).toBeGreaterThan(logBefore);
  });

  it('un payload de acción mal formado devuelve INVALID_PAYLOAD sin tocar el combate', async () => {
    const room = await readyWifiRoom();
    const battles = await startBattle(room);
    const waitingSocket = battles.host.battle.activeSeat === 0 ? room.guest : room.host;

    const response = await ack<Record<string, never>>(waitingSocket, 'battle:action', { type: 'hackear' });

    expect(response).toMatchObject({ ok: false, error: { code: 'INVALID_PAYLOAD' } });
  });

  it('una desconexión emite room:state con connected=false al rival y el cliente recupera la sala con room:rejoin', async () => {
    const room = await readyWifiRoom({ reconnectGraceMs: 10_000 });
    const hostSeesDisconnect = waitFor<RoomView>(room.host, 'room:state', (view) => view.players[1]?.connected === false);

    room.guest.disconnect();
    const disconnected = await hostSeesDisconnect;
    expect(disconnected.players[1]).toMatchObject({ seat: 1, connected: false });
    expect(disconnected.players[0]).toMatchObject({ seat: 0, connected: true });

    // Vuelve dentro del tiempo de gracia con un socket nuevo y el token de sesión (no el socket.id).
    const back = await connect(room.url);
    const wrongToken = await ack<RoomSessionResult>(back, 'room:rejoin', { code: room.code, sessionToken: 'token-falso' });
    expect(wrongToken).toMatchObject({ ok: false, error: { code: 'NOT_IN_ROOM' } });

    const hostSeesReturn = waitFor<RoomView>(room.host, 'room:state', (view) => view.players[1]?.connected === true);
    const rejoined = unwrap(
      await ack<RoomSessionResult>(back, 'room:rejoin', { code: room.code, sessionToken: room.guestToken }),
    );
    expect(rejoined.room.code).toBe(room.code);
    expect(rejoined.room.mySeat).toBe(1);
    expect(rejoined.room.status).toBe('selecting');
    expect(rejoined.room.players.every((player) => player.connected)).toBe(true);
    expect((await hostSeesReturn).players[1]?.connected).toBe(true);
  });

  it('reconectar durante el combate dentro del tiempo de gracia recibe el estado de la batalla', async () => {
    const room = await readyWifiRoom({ reconnectGraceMs: 10_000 });
    const battles = await startBattle(room);
    const logBefore = battles.guest.battle.log.length;

    room.guest.disconnect();
    const back = await connect(room.url);
    const backBattle = waitFor<BattleSnapshot>(back, 'battle:state');
    unwrap(await ack<RoomSessionResult>(back, 'room:rejoin', { code: room.code, sessionToken: room.guestToken }));

    const snapshot = await backBattle;
    expect(snapshot.mySeat).toBe(1);
    expect(snapshot.battle.status).toBe('active');
    expect(snapshot.battle.log.length).toBe(logBefore);
  });
});

describe('Socket.IO en vivo: orígenes permitidos', () => {
  const allowed = [DEFAULT_ORIGIN, LAN_ORIGIN];

  it('acepta un cliente WebSocket desde un origen LAN configurado en CORS_ORIGIN', async () => {
    const { url } = await startServer({ corsOrigins: allowed });

    const socket = await connect(url, { Origin: LAN_ORIGIN });

    expect(socket.connected).toBe(true);
  });

  it('rechaza un WebSocket desde un origen no permitido', async () => {
    const { url } = await startServer({ corsOrigins: allowed });

    await expect(connect(url, { Origin: 'http://evil.example' })).rejects.toThrow();
  });

  it('el polling devuelve la cabecera CORS solo para orígenes permitidos', async () => {
    const { url } = await startServer({ corsOrigins: allowed });
    const path = '/socket.io/?EIO=4&transport=polling';

    const lan = await fetch(`${url}${path}`, { headers: { Origin: LAN_ORIGIN } });
    expect(lan.status).toBe(200);
    expect(lan.headers.get('access-control-allow-origin')).toBe(LAN_ORIGIN);
    expect(lan.headers.get('access-control-allow-credentials')).toBe('true');
    await lan.text();

    const evil = await fetch(`${url}${path}`, { headers: { Origin: 'http://evil.example' } });
    expect(evil.status).toBe(403);
    expect(evil.headers.get('access-control-allow-origin')).toBeNull();
    await evil.text();
  });
});
