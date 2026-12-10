import { Injectable, OnDestroy, signal } from '@angular/core';
import { io, type Socket } from 'socket.io-client';
import type {
  Ack,
  BattleAction,
  BattleSnapshot,
  ClientToServerEvents,
  CreateRoomPayload,
  GameError,
  GameErrorCode,
  JoinRoomPayload,
  MatchmakingJoinPayload,
  MatchmakingStatus,
  RejoinRoomPayload,
  RoomMode,
  RoomSessionResult,
  RoomView,
  SelectCharacterPayload,
  ServerToClientEvents,
} from '@obp/shared';
import { apiBaseUrl } from '../api/api-url';

interface SavedRoomSession {
  code: string;
  token: string;
}

const SESSION_PREFIX = 'obp.room.';
const CONNECT_TIMEOUT_MS = 10_000;
const ACK_TIMEOUT_MS = 8_000;

/**
 * Fallos de red o de carga que no dicen nada sobre la sala. Si el reintento de reconexión
 * falla por estos motivos, la sesión guardada se conserva para el siguiente intento.
 */
const TRANSIENT_ERRORS: ReadonlySet<GameErrorCode> = new Set<GameErrorCode>(['INTERNAL_ERROR', 'RATE_LIMITED']);

function offlineError(message = 'Sin conexión con el servidor.'): GameError {
  return { code: 'INTERNAL_ERROR', message };
}

function readSaved(mode: RoomMode): SavedRoomSession | null {
  try {
    const raw = sessionStorage.getItem(`${SESSION_PREFIX}${mode}`);
    if (!raw) {
      return null;
    }
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) {
      return null;
    }
    const candidate = value as Record<string, unknown>;
    return typeof candidate['code'] === 'string' && typeof candidate['token'] === 'string'
      ? { code: candidate['code'], token: candidate['token'] }
      : null;
  } catch {
    return null;
  }
}

function writeSaved(mode: RoomMode, session: SavedRoomSession | null): void {
  try {
    const key = `${SESSION_PREFIX}${mode}`;
    if (session) {
      sessionStorage.setItem(key, JSON.stringify(session));
    } else {
      sessionStorage.removeItem(key);
    }
  } catch {
    // Sin sessionStorage la reconexión automática no está disponible.
  }
}

/**
 * Cliente Socket.IO de salas y combates. Mantiene el estado que llega del servidor y
 * expone operaciones con ack. El servidor es la única autoridad del combate.
 */
@Injectable({ providedIn: 'root' })
export class GameSocketService implements OnDestroy {
  private socket: Socket<ServerToClientEvents, ClientToServerEvents> | null = null;
  private mode: RoomMode | null = null;
  private restorePromise: Promise<void> | null = null;
  /** Se incrementa al borrar la sesión o cerrar la conexión: invalida respuestas de reconexión en vuelo. */
  private sessionEpoch = 0;
  /** Acks sin respuesta. Se resuelven con error al cerrarse la conexión, sin esperar al tiempo límite. */
  private readonly pendingAcks = new Set<() => void>();

  private readonly connectedState = signal(false);
  private readonly roomState = signal<RoomView | null>(null);
  private readonly battleState = signal<BattleSnapshot | null>(null);
  private readonly matchmakingState = signal<MatchmakingStatus>('idle');
  private readonly errorState = signal<GameError | null>(null);
  private readonly closedState = signal<string | null>(null);

  /** Hay una conexión abierta con el servidor. */
  readonly connected = this.connectedState.asReadonly();
  /** Sala actual, o null si el jugador está en el vestíbulo. */
  readonly room = this.roomState.asReadonly();
  /** Último estado de combate recibido. */
  readonly battle = this.battleState.asReadonly();
  /** Estado de la búsqueda de partida online. */
  readonly matchmaking = this.matchmakingState.asReadonly();
  /** Último error del servidor. El jugador puede descartarlo. */
  readonly error = this.errorState.asReadonly();
  /** Motivo por el que el servidor cerró la sala. */
  readonly closed = this.closedState.asReadonly();

  /**
   * Abre la conexión con el modo elegido. Si el navegador guardó una sala de este modo,
   * intenta volver a ella (reconexión tras recargar o perder la red).
   */
  async connect(mode: RoomMode): Promise<void> {
    // Un socket destruido (rechazo de auth o desconexión forzada por el servidor) no reintenta
    // solo: `active` es false y hay que crear uno nuevo.
    if (this.socket && this.mode === mode && (this.socket.connected || this.socket.active)) {
      if (!this.socket.connected) {
        await this.waitForConnect(this.socket);
      }
      await this.restoreSavedRoom();
      return;
    }

    this.teardown();
    this.mode = mode;
    this.closedState.set(null);
    this.errorState.set(null);
    this.roomState.set(null);
    this.battleState.set(null);
    this.matchmakingState.set('idle');

    const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(apiBaseUrl(), {
      autoConnect: false,
      auth: { mode },
      withCredentials: true,
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 500,
      reconnectionDelayMax: 3_000,
    });
    this.socket = socket;
    this.attach(socket, mode);
    socket.connect();
    await this.waitForConnect(socket);
    await this.restoreSavedRoom();
  }

  /** Cierra la conexión y borra el estado local (no borra la sesión de sala guardada). */
  disconnect(): void {
    this.teardown();
    this.mode = null;
  }

  ngOnDestroy(): void {
    this.teardown();
  }

  dismissError(): void {
    this.errorState.set(null);
  }

  dismissClosed(): void {
    this.closedState.set(null);
  }

  // ------------------------------------------------------------------ salas

  async createRoom(payload: CreateRoomPayload): Promise<Ack<RoomSessionResult>> {
    const response = await this.request<RoomSessionResult>((done) => this.socket?.emit('room:create', payload, done));
    if (response.ok) {
      this.applySession(response.data);
    }
    return response;
  }

  async joinRoom(payload: JoinRoomPayload): Promise<Ack<RoomSessionResult>> {
    const response = await this.request<RoomSessionResult>((done) => this.socket?.emit('room:join', payload, done));
    if (response.ok) {
      this.applySession(response.data);
    }
    return response;
  }

  async selectCharacter(characterId: string): Promise<Ack<{ room: RoomView }>> {
    const payload: SelectCharacterPayload = { characterId };
    const response = await this.request<{ room: RoomView }>((done) =>
      this.socket?.emit('room:select-character', payload, done),
    );
    if (response.ok) {
      this.roomState.set(response.data.room);
    }
    return response;
  }

  async setReady(ready: boolean): Promise<Ack<{ room: RoomView }>> {
    const response = await this.request<{ room: RoomView }>((done) =>
      this.socket?.emit('room:ready', { ready }, done),
    );
    if (response.ok) {
      this.roomState.set(response.data.room);
    }
    return response;
  }

  async startBattle(): Promise<Ack<{ room: RoomView }>> {
    const response = await this.request<{ room: RoomView }>((done) => this.socket?.emit('room:start', done));
    if (response.ok) {
      this.roomState.set(response.data.room);
    }
    return response;
  }

  /** Sale de la sala. Si hay combate en curso, el servidor lo da por abandonado. */
  async leaveRoom(): Promise<Ack<Record<string, never>>> {
    // La intención de salir invalida una reconexión en curso desde ya.
    this.sessionEpoch += 1;
    const response = await this.request<Record<string, never>>((done) => this.socket?.emit('room:leave', done));
    this.clearSession();
    this.roomState.set(null);
    this.battleState.set(null);
    return response;
  }

  // ------------------------------------------------------------------ combate

  async sendAction(action: BattleAction): Promise<Ack<Record<string, never>>> {
    return this.request<Record<string, never>>((done) => this.socket?.emit('battle:action', action, done));
  }

  // ------------------------------------------------------------ emparejamiento

  async joinMatchmaking(characterId: string): Promise<Ack<{ status: MatchmakingStatus }>> {
    const payload: MatchmakingJoinPayload = { characterId };
    const response = await this.request<{ status: MatchmakingStatus }>((done) =>
      this.socket?.emit('matchmaking:join', payload, done),
    );
    if (response.ok) {
      this.matchmakingState.set(response.data.status);
    }
    return response;
  }

  async cancelMatchmaking(): Promise<Ack<{ status: MatchmakingStatus }>> {
    const response = await this.request<{ status: MatchmakingStatus }>((done) =>
      this.socket?.emit('matchmaking:cancel', done),
    );
    if (response.ok) {
      this.matchmakingState.set(response.data.status);
    }
    return response;
  }

  /** Limpia la sala guardada, por ejemplo al volver al vestíbulo tras un combate. */
  forgetSession(): void {
    this.clearSession();
    this.roomState.set(null);
    this.battleState.set(null);
  }

  // ------------------------------------------------------------------ internos

  private attach(socket: Socket<ServerToClientEvents, ClientToServerEvents>, mode: RoomMode): void {
    socket.on('connect', () => {
      this.connectedState.set(true);
      void this.restoreSavedRoom();
    });
    socket.on('disconnect', () => {
      this.connectedState.set(false);
      // El servidor saca al jugador de la cola al desconectarse; la UI no debe seguir "buscando".
      if (this.matchmakingState() === 'searching') {
        this.matchmakingState.set('idle');
      }
      // Las respuestas de este socket no llegarán; no se espera al tiempo límite.
      this.cancelPendingAcks();
    });
    socket.on('connect_error', (error: Error) => {
      this.connectedState.set(false);
      if (error.message === 'AUTH_REQUIRED') {
        this.errorState.set({ code: 'AUTH_REQUIRED', message: 'Inicia sesión para jugar online.' });
      }
    });
    socket.on('room:state', (room: RoomView) => {
      if (mode !== this.mode) {
        return;
      }
      this.roomState.set(room);
      this.closedState.set(null);
    });
    socket.on('battle:state', (snapshot: BattleSnapshot) => {
      this.roomState.update((room) =>
        room && room.status !== 'battle' && room.status !== 'finished' ? { ...room, status: 'battle' } : room,
      );
      this.battleState.set(snapshot);
    });
    socket.on('matchmaking:status', (data: { status: MatchmakingStatus; code?: string }) => {
      this.matchmakingState.set(data.status);
    });
    socket.on('room:closed', (data: { code: string; reason: string }) => {
      this.clearSession();
      this.roomState.set(null);
      this.battleState.set(null);
      this.matchmakingState.set('idle');
      this.closedState.set(data.reason);
    });
    socket.on('error:game', (error: GameError) => {
      this.errorState.set(error);
    });
  }

  private waitForConnect(socket: Socket<ServerToClientEvents, ClientToServerEvents>): Promise<void> {
    if (socket.connected) {
      return Promise.resolve();
    }
    return new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => {
        cleanup();
        reject(new Error('No se pudo conectar con el servidor.'));
      }, CONNECT_TIMEOUT_MS);
      const onConnect = (): void => {
        cleanup();
        resolve();
      };
      const onError = (error: Error): void => {
        cleanup();
        reject(new Error(error.message === 'AUTH_REQUIRED' ? 'AUTH_REQUIRED' : 'No se pudo conectar con el servidor.'));
      };
      const cleanup = (): void => {
        clearTimeout(timeout);
        socket.off('connect', onConnect);
        socket.off('connect_error', onError);
      };
      socket.once('connect', onConnect);
      socket.once('connect_error', onError);
    });
  }

  private restoreSavedRoom(): Promise<void> {
    if (this.restorePromise) {
      return this.restorePromise;
    }
    this.restorePromise = this.tryRestoreSavedRoom().finally(() => {
      this.restorePromise = null;
    });
    return this.restorePromise;
  }

  private async tryRestoreSavedRoom(): Promise<void> {
    const mode = this.mode;
    const socket = this.socket;
    if (!mode || !socket?.connected) {
      return;
    }
    const saved = readSaved(mode);
    if (!saved) {
      return;
    }
    const epoch = this.sessionEpoch;
    const payload: RejoinRoomPayload = { code: saved.code, sessionToken: saved.token };
    const response = await this.request<RoomSessionResult>((done) => socket.emit('room:rejoin', payload, done));
    // Si el jugador salió o se cerró la conexión mientras esperaba, la respuesta ya no aplica.
    if (epoch !== this.sessionEpoch) {
      return;
    }
    if (response.ok) {
      this.applySession(response.data);
    } else if (!TRANSIENT_ERRORS.has(response.error.code)) {
      this.clearSession();
    }
  }

  private applySession(data: RoomSessionResult): void {
    if (!this.mode) {
      return;
    }
    this.roomState.set(data.room);
    writeSaved(this.mode, { code: data.room.code, token: data.sessionToken });
  }

  private clearSession(): void {
    this.sessionEpoch += 1;
    if (this.mode) {
      writeSaved(this.mode, null);
    }
  }

  private request<T>(
    send: (done: (response: Ack<T>) => void) => void,
  ): Promise<Ack<T>> {
    const socket = this.socket;
    if (!socket?.connected) {
      return Promise.resolve({ ok: false, error: offlineError() });
    }
    return new Promise<Ack<T>>((resolve) => {
      let settled = false;
      const finish = (response: Ack<T>): void => {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(timer);
        this.pendingAcks.delete(cancel);
        resolve(response);
      };
      const cancel = (): void => {
        finish({ ok: false, error: offlineError('La conexión se cerró antes de recibir respuesta.') });
      };
      const timer = setTimeout(() => {
        finish({ ok: false, error: offlineError('El servidor no respondió a tiempo.') });
      }, ACK_TIMEOUT_MS);
      this.pendingAcks.add(cancel);
      try {
        send(finish);
      } catch {
        finish({ ok: false, error: offlineError('No se pudo enviar la petición.') });
      }
    });
  }

  private cancelPendingAcks(): void {
    for (const cancel of [...this.pendingAcks]) {
      cancel();
    }
  }

  private teardown(): void {
    this.cancelPendingAcks();
    this.sessionEpoch += 1;
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }
    this.connectedState.set(false);
    this.roomState.set(null);
    this.battleState.set(null);
    this.matchmakingState.set('idle');
    this.errorState.set(null);
    this.restorePromise = null;
  }
}
