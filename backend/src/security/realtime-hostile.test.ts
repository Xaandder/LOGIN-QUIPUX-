import { afterEach, describe, expect, it } from 'vitest';
import { createServer, type Server } from 'node:http';
import { io, type Socket } from 'socket.io-client';
import { listCharacters, type Ack, type BattleSnapshot, type RoomSessionResult, type RoomView } from '@obp/shared';
import { createRealtimeServer, type RealtimeHandle } from '../realtime/server.js';
import type { RealtimeDeps } from '../realtime/types.js';

/*
 * Clientes Socket.IO reales contra un servidor de prueba. Dependencias falsas: sin base
 * de datos, sin red externa. La sesión de prueba viaja en la cookie `obp_session=<userId>`.
 */

const ALLOWED = 'http://localhost:4200';
const EVIL = 'http://malicioso.example';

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
  const handle = createRealtimeServer(httpServer, { corsOrigins: [ALLOWED], reconnectGraceMs: 60_000 }, deps);
  handles.push(handle);
  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  const address = httpServer.address();
  if (!address || typeof address === 'string') {
    throw new Error('Sin puerto para las pruebas.');
  }
  return `http://127.0.0.1:${address.port}`;
}

async function connect(url: string, mode: 'wifi' | 'online', userId?: string, origin?: string): Promise<Socket> {
  const headers: Record<string, string> = {};
  if (userId) {
    headers['cookie'] = `obp_session=${userId}`;
  }
  if (origin) {
    headers['origin'] = origin;
  }
  const socket = io(url, {
    transports: ['websocket'],
    forceNew: true,
    reconnection: false,
    auth: { mode },
    extraHeaders: headers,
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

function waitFor<T>(socket: Socket, event: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, listener);
      reject(new Error(`Tiempo de espera agotado para ${event}.`));
    }, 5000);
    const listener = (value: T): void => {
      clearTimeout(timer);
      socket.off(event, listener);
      resolve(value);
    };
    socket.on(event, listener);
  });
}

function errorCodeOf<T>(ack: Ack<T>): string | null {
  return ack.ok ? null : ack.error.code;
}

async function startWifiBattle(url: string): Promise<{ host: Socket; guest: Socket; snapshot: BattleSnapshot }> {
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
  const started = await emitAck<{ room: RoomView }>(host, 'room:start');
  if (!started.ok) {
    throw new Error(`No se pudo iniciar: ${started.error.code}`);
  }
  return { host, guest, snapshot: await hostBattle };
}

afterEach(async () => {
  for (const socket of sockets.splice(0)) {
    socket.disconnect();
  }
  for (const handle of handles.splice(0)) {
    await handle.dispose();
  }
});

describe('payloads maliciosos por Socket.IO', () => {
  it('sin cuerpo o con cuerpos no objeto responde INVALID_PAYLOAD y el servidor sigue operativo', async () => {
    const url = await startServer();
    const attacker = await connect(url, 'wifi');
    for (const body of [undefined, null, 'texto', 42, [], ['ABCDEF']]) {
      const ack = await emitAck(attacker, 'room:join', body);
      expect(errorCodeOf(ack)).toBe('INVALID_PAYLOAD');
    }
    const ok = await emitAck<RoomSessionResult>(attacker, 'room:create', { mode: 'wifi', characterId: 'kaido' });
    expect(ok.ok).toBe(true);
  });

  it('códigos de sala con tipos incorrectos o formato inválido se rechazan sin desconectar', async () => {
    const url = await startServer();
    const socket = await connect(url, 'wifi');
    for (const code of [123456, null, ['ABCDEF'], { $ne: '' }, 'abcdef', 'ABCDEI', 'ABC']) {
      const ack = await emitAck(socket, 'room:join', { code, characterId: 'kaido', name: 'x' });
      expect(errorCodeOf(ack), JSON.stringify(code)).toBe('INVALID_PAYLOAD');
    }
    expect(socket.connected).toBe(true);
  });

  it('un characterId inexistente o de prototipo responde UNKNOWN_CHARACTER o INVALID_PAYLOAD', async () => {
    const url = await startServer();
    const socket = await connect(url, 'wifi');
    const unknown = await emitAck(socket, 'room:create', { mode: 'wifi', characterId: 'nope' });
    expect(errorCodeOf(unknown)).toBe('UNKNOWN_CHARACTER');
    const proto = await emitAck(socket, 'room:create', { mode: 'wifi', characterId: '__proto__' });
    expect(errorCodeOf(proto)).toBe('UNKNOWN_CHARACTER');
    const object = await emitAck(socket, 'room:create', { mode: 'wifi', characterId: { $gt: '' } });
    expect(errorCodeOf(object)).toBe('INVALID_PAYLOAD');
  });

  it('un nombre enorme se acepta pero se recorta a 24 caracteres', async () => {
    const url = await startServer();
    const socket = await connect(url, 'wifi');
    const ack = await emitAck<RoomSessionResult>(socket, 'room:create', {
      mode: 'wifi',
      characterId: 'kaido',
      name: 'N'.repeat(20_000),
    });
    expect(ack.ok).toBe(true);
    if (ack.ok) {
      expect(ack.data.room.players[0]?.name).toHaveLength(24);
    }
  });

  it('una cadena de 20 kb como characterId se rechaza sin afectar al servidor', async () => {
    const url = await startServer();
    const socket = await connect(url, 'wifi');
    const ack = await emitAck(socket, 'room:create', { mode: 'wifi', characterId: 'A'.repeat(20_000) });
    expect(errorCodeOf(ack)).toBe('INVALID_PAYLOAD');
    const alive = await emitAck<RoomSessionResult>(socket, 'room:create', { mode: 'wifi', characterId: 'kaido' });
    expect(alive.ok).toBe(true);
  });

  it('un mensaje mayor del límite de Socket.IO (1 MB) no tumba a otros clientes', async () => {
    const url = await startServer();
    const bystander = await connect(url, 'wifi');
    const attacker = await connect(url, 'wifi');
    const dropped = new Promise<string>((resolve) => attacker.once('disconnect', (reason) => resolve(reason)));
    attacker.emit('room:create', { mode: 'wifi', characterId: 'kaido', name: 'X'.repeat(2_000_000) });
    await dropped;
    const ack = await emitAck<RoomSessionResult>(bystander, 'room:create', { mode: 'wifi', characterId: 'kaido' });
    expect(ack.ok).toBe(true);
  });

  it('modo online sin sesión: rechazo en el handshake (AUTH_REQUIRED) y no hay sala', async () => {
    const url = await startServer();
    await expect(connect(url, 'online')).rejects.toThrow('AUTH_REQUIRED');
  });

  it('crear sala online con personaje desbloqueado solo con sesión válida', async () => {
    const url = await startServer();
    const socket = await connect(url, 'online', 'user-1');
    const ack = await emitAck<RoomSessionResult>(socket, 'room:create', { mode: 'online', characterId: 'kaido' });
    expect(ack.ok).toBe(true);
  });
});

describe('límites de frecuencia en tiempo real', () => {
  it('room:create admite 5 intentos en 10 s y rechaza el sexto con RATE_LIMITED', async () => {
    const url = await startServer();
    const socket = await connect(url, 'wifi');
    const codes: (string | null)[] = [];
    for (let i = 0; i < 6; i += 1) {
      codes.push(errorCodeOf(await emitAck(socket, 'room:create', { mode: 'wifi', characterId: 'kaido' })));
    }
    // El límite se evalúa antes que las validaciones de dominio: los 5 primeros no son RATE_LIMITED
    // (aquí dan ALREADY_IN_ROOM porque el socket ya tiene sala) y el sexto sí.
    expect(codes.slice(0, 5).some((code) => code === 'RATE_LIMITED')).toBe(false);
    expect(codes[5]).toBe('RATE_LIMITED');
  });

  it('battle:action aplica el límite por socket (5 por segundo)', async () => {
    const url = await startServer();
    const { host, guest, snapshot } = await startWifiBattle(url);
    const active = snapshot.yourTurn ? host : guest;
    const codes: (string | null)[] = [];
    for (let i = 0; i < 6; i += 1) {
      codes.push(errorCodeOf(await emitAck(active, 'battle:action', { type: 'basic' })));
    }
    expect(codes).toContain('RATE_LIMITED');
  });

  // room:join tiene límite de frecuencia (hallazgo 4 corregido): protege el sondeo de códigos de sala.
  it('room:join tiene límite de frecuencia (sondeo de códigos de sala)', async () => {
    const url = await startServer();
    const socket = await connect(url, 'wifi');
    const codes: (string | null)[] = [];
    for (let i = 0; i < 30; i += 1) {
      codes.push(errorCodeOf(await emitAck(socket, 'room:join', { code: 'ABCDEF', characterId: 'kaido', name: 'x' })));
    }
    expect(codes).toContain('RATE_LIMITED');
  });
});

describe('autoridad sobre salas, turnos y habilidades', () => {
  it('un tercer socket que no está en la sala no puede actuar en el combate', async () => {
    const url = await startServer();
    const { snapshot } = await startWifiBattle(url);
    void snapshot;
    const outsider = await connect(url, 'wifi');
    const ack = await emitAck(outsider, 'battle:action', { type: 'basic' });
    expect(errorCodeOf(ack)).toBe('NOT_IN_ROOM');
  });

  it('el jugador que no tiene el turno recibe NOT_YOUR_TURN', async () => {
    const url = await startServer();
    const { host, guest, snapshot } = await startWifiBattle(url);
    const inactive = snapshot.yourTurn ? guest : host;
    const ack = await emitAck(inactive, 'battle:action', { type: 'basic' });
    expect(errorCodeOf(ack)).toBe('NOT_YOUR_TURN');
  });

  it('una habilidad de otro personaje se rechaza en el servidor (INVALID_ACTION)', async () => {
    const url = await startServer();
    const { host, guest, snapshot } = await startWifiBattle(url);
    const active = snapshot.yourTurn ? host : guest;
    // Luffy tiene el turno o Zoro: se pide la técnica del rival.
    const foreign = snapshot.yourTurn ? 'corte-santoryu' : 'puno-gomu';
    const ack = await emitAck(active, 'battle:action', { type: 'skill', skillId: foreign });
    expect(errorCodeOf(ack)).toBe('INVALID_ACTION');
  });

  it('un token de sala ajeno no reclama un asiento (rejoin)', async () => {
    const url = await startServer();
    const host = await connect(url, 'wifi');
    const created = await emitAck<RoomSessionResult>(host, 'room:create', { mode: 'wifi', characterId: 'kaido' });
    if (!created.ok) {
      throw new Error('No se pudo crear la sala.');
    }
    const intruder = await connect(url, 'wifi');
    const ack = await emitAck(intruder, 'room:rejoin', {
      code: created.data.room.code,
      sessionToken: 'token-inventado-de-un-atacante',
    });
    expect(errorCodeOf(ack)).toBe('NOT_IN_ROOM');
  });

  it('solo el anfitrión puede iniciar la partida', async () => {
    const url = await startServer();
    const host = await connect(url, 'wifi');
    const guest = await connect(url, 'wifi');
    const created = await emitAck<RoomSessionResult>(host, 'room:create', { mode: 'wifi', characterId: 'kaido' });
    if (!created.ok) {
      throw new Error('No se pudo crear la sala.');
    }
    await emitAck(guest, 'room:join', { code: created.data.room.code, characterId: 'sanji', name: 'Sanji' });
    const ack = await emitAck(guest, 'room:start');
    expect(errorCodeOf(ack)).toBe('NOT_HOST');
  });

  it('un error inesperado nunca reenvía el mensaje interno al cliente', async () => {
    // Un payload normal no provoca errores internos; la garantía se comprueba en toGameError (ver rate-limit.test.ts).
    const url = await startServer();
    const socket = await connect(url, 'wifi');
    const ack = await emitAck(socket, 'battle:action', { type: 'skill', skillId: 'x'.repeat(65) });
    expect(JSON.stringify(ack)).not.toMatch(/at |stack|node_modules/);
  });
});

describe('origen en el handshake de Socket.IO', () => {
  // Hallazgo original (media-baja): Socket.IO solo aplicaba `cors` a polling; un WebSocket con Origin ajeno
  // se aceptaba. Corregido por otro agente en realtime/server.ts (`allowRequest`, 20:58). Esta prueba es la
  // regresión de ese arreglo: sin el bloque `allowRequest` debe fallar.
  it('un WebSocket online desde un origen no permitido se rechaza en el upgrade', async () => {
    const url = await startServer();
    await expect(connect(url, 'online', 'user-1', EVIL)).rejects.toThrow();
  });

  it('el handshake por polling (el que usa el navegador al inicio) también rechaza un origen ajeno', async () => {
    const url = await startServer();
    const socket = io(url, {
      transports: ['polling'],
      forceNew: true,
      reconnection: false,
      auth: { mode: 'online' },
      extraHeaders: { cookie: 'obp_session=user-1', origin: EVIL },
    });
    sockets.push(socket);
    const outcome = await new Promise<string>((resolve) => {
      const timer = setTimeout(() => resolve('TIMEOUT'), 5000);
      socket.once('connect', () => {
        clearTimeout(timer);
        resolve('CONECTADO');
      });
      socket.once('connect_error', () => {
        clearTimeout(timer);
        resolve('RECHAZADO');
      });
    });
    expect(outcome).toBe('RECHAZADO');
  });

  it('un WebSocket online desde el origen permitido se acepta (control positivo)', async () => {
    const url = await startServer();
    const socket = await connect(url, 'online', 'user-1', ALLOWED);
    expect(socket.connected).toBe(true);
  });
});
