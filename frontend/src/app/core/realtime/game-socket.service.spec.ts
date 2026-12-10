import { TestBed } from '@angular/core/testing';
import type { GameError, RoomView } from '@obp/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GameSocketService } from './game-socket.service';

const ioMock = vi.hoisted(() => ({ io: vi.fn() }));

vi.mock('socket.io-client', () => ({ io: ioMock.io }));

type Listener = (...args: unknown[]) => void;
interface ListenerEntry {
  fn: Listener;
  once: boolean;
}

/** Doble mínimo de Socket.IO: registra listeners y emisiones, y permite disparar eventos del servidor. */
class FakeSocket {
  connected = false;
  active = true;
  readonly sent: { event: string; args: unknown[] }[] = [];
  private readonly listeners = new Map<string, ListenerEntry[]>();

  on(event: string, fn: Listener): this {
    this.entries(event).push({ fn, once: false });
    return this;
  }

  once(event: string, fn: Listener): this {
    this.entries(event).push({ fn, once: true });
    return this;
  }

  off(event: string, fn: Listener): this {
    const list = this.entries(event);
    const index = list.findIndex((entry) => entry.fn === fn);
    if (index >= 0) {
      list.splice(index, 1);
    }
    return this;
  }

  removeAllListeners(): this {
    this.listeners.clear();
    return this;
  }

  connect(): this {
    return this;
  }

  disconnect(): this {
    this.connected = false;
    this.active = false;
    return this;
  }

  emit(event: string, ...args: unknown[]): this {
    this.sent.push({ event, args });
    return this;
  }

  /** Simula la conexión establecida: el servicio recibe `connect`. */
  open(): void {
    this.connected = true;
    this.fire('connect');
  }

  /** Dispara un evento como si lo emitiera el servidor. */
  fire(event: string, ...args: unknown[]): void {
    for (const entry of [...this.entries(event)]) {
      if (entry.once) {
        this.off(event, entry.fn);
      }
      entry.fn(...args);
    }
  }

  /** Responde al último ack pedido para un evento. */
  reply(event: string, response: unknown): void {
    const last = [...this.sent].reverse().find((item) => item.event === event);
    const ack = last?.args.at(-1);
    if (typeof ack !== 'function') {
      throw new Error(`No hay ack pendiente para ${event}.`);
    }
    (ack as (value: unknown) => void)(response);
  }

  private entries(event: string): ListenerEntry[] {
    const list = this.listeners.get(event) ?? [];
    this.listeners.set(event, list);
    return list;
  }
}

const ROOM: RoomView = {
  code: 'K7P2QM',
  mode: 'wifi',
  status: 'waiting',
  players: [{ seat: 0, name: 'Luffy', characterId: 'monkey-d-luffy', ready: false, connected: true }],
  hostSeat: 0,
  mySeat: 0,
};

const SESSION_KEY = 'obp.room.wifi';
const ACK_TIMEOUT_MESSAGE = 'El servidor no respondió a tiempo.';

const sockets: FakeSocket[] = [];

function lastSocket(): FakeSocket {
  const socket = sockets.at(-1);
  if (!socket) {
    throw new Error('No se ha creado ningún socket.');
  }
  return socket;
}

/** Abre una conexión de prueba y espera a que el servicio la dé por lista. */
async function openConnection(service: GameSocketService, mode: 'wifi' | 'online' = 'wifi'): Promise<FakeSocket> {
  const pending = service.connect(mode);
  const socket = lastSocket();
  socket.open();
  await pending;
  return socket;
}

function savedSession(): { code: string; token: string } | null {
  const raw = sessionStorage.getItem(SESSION_KEY);
  return raw ? (JSON.parse(raw) as { code: string; token: string }) : null;
}

describe('GameSocketService', () => {
  let service: GameSocketService;

  beforeEach(() => {
    vi.useFakeTimers();
    sessionStorage.clear();
    sockets.length = 0;
    ioMock.io.mockReset();
    ioMock.io.mockImplementation(() => {
      const socket = new FakeSocket();
      sockets.push(socket);
      return socket;
    });
    TestBed.configureTestingModule({});
    service = TestBed.inject(GameSocketService);
  });

  afterEach(() => {
    service.disconnect();
    vi.useRealTimers();
    sessionStorage.clear();
  });

  describe('salas', () => {
    it('crear sala guarda la sesión en sessionStorage y actualiza la sala', async () => {
      const socket = await openConnection(service);

      const pending = service.createRoom({ mode: 'wifi', characterId: 'monkey-d-luffy', name: 'Luffy' });
      expect(socket.sent.at(-1)?.event).toBe('room:create');
      expect(socket.sent.at(-1)?.args[0]).toEqual({ mode: 'wifi', characterId: 'monkey-d-luffy', name: 'Luffy' });
      socket.reply('room:create', { ok: true, data: { room: ROOM, sessionToken: 'token-anfitrion' } });
      const response = await pending;

      expect(response.ok).toBe(true);
      expect(service.room()).toEqual(ROOM);
      expect(savedSession()).toEqual({ code: 'K7P2QM', token: 'token-anfitrion' });
    });

    it.each([
      ['código con formato inválido', 'INVALID_PAYLOAD', 'Datos de la solicitud no válidos.'],
      ['sala inexistente', 'ROOM_NOT_FOUND', 'No existe ninguna sala con ese código.'],
      ['sala llena', 'ROOM_FULL', 'La sala ya está completa.'],
    ] as const)('unirse con %s deja el error y no guarda sesión', async (_label, code, message) => {
      const socket = await openConnection(service);
      const error: GameError = { code, message };

      const pending = service.joinRoom({ code: 'MAL', characterId: 'roronoa-zoro' });
      // El servidor emite error:game y responde el ack con el mismo error.
      socket.fire('error:game', error);
      socket.reply('room:join', { ok: false, error });
      const response = await pending;

      expect(response).toEqual({ ok: false, error });
      expect(service.error()).toEqual(error);
      expect(service.room()).toBeNull();
      expect(savedSession()).toBeNull();
    });

    it('room:closed limpia la sala, el combate y la sesión guardada', async () => {
      const socket = await openConnection(service);
      const pending = service.createRoom({ mode: 'wifi', characterId: 'monkey-d-luffy' });
      socket.reply('room:create', { ok: true, data: { room: ROOM, sessionToken: 'token-anfitrion' } });
      await pending;
      expect(service.room()).not.toBeNull();

      socket.fire('room:closed', { code: 'K7P2QM', reason: 'host_left' });

      expect(service.room()).toBeNull();
      expect(service.battle()).toBeNull();
      expect(service.closed()).toBe('host_left');
      expect(savedSession()).toBeNull();
    });

    it('un ack sin respuesta devuelve error al cumplirse el tiempo límite', async () => {
      await openConnection(service);
      let settled = false;

      const pending = service.createRoom({ mode: 'wifi', characterId: 'monkey-d-luffy' }).then((response) => {
        settled = true;
        return response;
      });
      await vi.advanceTimersByTimeAsync(7_999);
      expect(settled).toBe(false);

      await vi.advanceTimersByTimeAsync(1);
      const response = await pending;

      expect(response).toEqual({ ok: false, error: { code: 'INTERNAL_ERROR', message: ACK_TIMEOUT_MESSAGE } });
      expect(savedSession()).toBeNull();
    });

    it('leaveRoom borra la sesión guardada y vacía la sala', async () => {
      const socket = await openConnection(service);
      const created = service.createRoom({ mode: 'wifi', characterId: 'monkey-d-luffy' });
      socket.reply('room:create', { ok: true, data: { room: ROOM, sessionToken: 'token-anfitrion' } });
      await created;
      expect(savedSession()).not.toBeNull();

      const left = service.leaveRoom();
      socket.reply('room:leave', { ok: true, data: {} });
      const response = await left;

      expect(response.ok).toBe(true);
      expect(savedSession()).toBeNull();
      expect(service.room()).toBeNull();
    });
  });

  describe('conexión y reconexión', () => {
    it('un ack pendiente se resuelve con error al desconectarse, sin esperar al tiempo límite', async () => {
      const socket = await openConnection(service);
      const pending = service.leaveRoom();

      socket.fire('disconnect', 'transport close');
      const response = await pending;

      expect(response.ok).toBe(false);
    });

    it('tras un rechazo de autenticación crea un socket nuevo al volver a conectar', async () => {
      const first = service.connect('online');
      lastSocket().fire('connect_error', new Error('AUTH_REQUIRED'));
      await expect(first).rejects.toThrow('AUTH_REQUIRED');
      // Socket.IO destruye el socket tras un CONNECT_ERROR: deja de estar activo.
      lastSocket().active = false;

      const second = service.connect('online');
      expect(ioMock.io).toHaveBeenCalledTimes(2);
      lastSocket().open();
      await expect(second).resolves.toBeUndefined();
    });

    it('un fallo transitorio al reconectar conserva la sesión guardada', async () => {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({ code: 'K7P2QM', token: 'token-anfitrion' }));
      const pending = service.connect('wifi');
      const socket = lastSocket();
      socket.open();

      expect(socket.sent.at(-1)?.event).toBe('room:rejoin');
      expect(socket.sent.at(-1)?.args[0]).toEqual({ code: 'K7P2QM', sessionToken: 'token-anfitrion' });
      socket.reply('room:rejoin', { ok: false, error: { code: 'INTERNAL_ERROR', message: ACK_TIMEOUT_MESSAGE } });
      await pending;

      expect(savedSession()).toEqual({ code: 'K7P2QM', token: 'token-anfitrion' });
    });

    it('si el servidor rechaza la sesión guardada (sala inexistente), la borra', async () => {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({ code: 'K7P2QM', token: 'token-viejo' }));
      const pending = service.connect('wifi');
      const socket = lastSocket();
      socket.open();
      socket.reply('room:rejoin', {
        ok: false,
        error: { code: 'ROOM_NOT_FOUND', message: 'No existe ninguna sala con ese código.' },
      });
      await pending;

      expect(savedSession()).toBeNull();
      expect(service.room()).toBeNull();
    });

    it('una reconexión que responde después de salir de la sala no vuelve a guardar la sesión', async () => {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({ code: 'K7P2QM', token: 'token-anfitrion' }));
      const connecting = service.connect('wifi');
      const socket = lastSocket();
      socket.open();
      // El rejoin queda en vuelo; el jugador sale antes de que responda.
      const left = service.leaveRoom();
      // El ack de salida llega antes que la respuesta de rejoin que estaba en vuelo.
      socket.reply('room:leave', { ok: true, data: {} });
      await left;
      socket.reply('room:rejoin', { ok: true, data: { room: ROOM, sessionToken: 'token-anfitrion' } });
      await connecting;

      expect(savedSession()).toBeNull();
      expect(service.room()).toBeNull();
    });
  });
});
