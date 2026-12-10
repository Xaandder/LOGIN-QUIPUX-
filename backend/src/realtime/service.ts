import {
  applyAction,
  BattleError,
  createBattle,
  forfeit,
  sanitizeDisplayName,
  type BattleAction,
  type BattleState,
  type GameError,
  type MatchmakingStatus,
  type RoomSessionResult,
  type RoomView,
  type Seat,
} from '@obp/shared';
import { battleSnapshot, createBattleSession, finishReasonOf, mapBattleError } from './battles.js';
import { internalError, RealtimeError, summarizeError } from './errors.js';
import { createId, createSeed, createSessionToken } from './ids.js';
import { MatchmakingQueue, type QueueEntry } from './matchmaking.js';
import {
  parseBattleAction,
  parseCreateRoom,
  parseJoinRoom,
  parseMatchmakingJoin,
  parseReady,
  parseRejoinRoom,
  parseSelectCharacter,
} from './payloads.js';
import { RATE_RULES, RateLimiter, type RateRule } from './rate-limit.js';
import {
  clearGrace,
  findMemberByToken,
  findMemberByUser,
  findMemberBySocket,
  GUEST_SEAT,
  HOST_SEAT,
  membersOf,
  RoomStore,
  toRoomView,
} from './rooms.js';
import type {
  BattleSession,
  MemberRecord,
  RealtimeDeps,
  RealtimeServer,
  RealtimeSocket,
  RoomRecord,
} from './types.js';

const HOST_DEFAULT_NAME = 'Jugador 1';
const GUEST_DEFAULT_NAME = 'Jugador 2';
const PERSISTENCE_ERROR_MESSAGE = 'No se pudo guardar el resultado de la partida. El combate continúa.';

type RemovalReason = 'left' | 'disconnected';

/**
 * Lógica de salas, emparejamiento y combates. El servidor es la única autoridad:
 * valida cada entrada, decide el resultado y emite solo lo que cada asiento puede ver.
 */
export class RealtimeService {
  readonly rooms = new RoomStore();
  private readonly queue = new MatchmakingQueue();
  private readonly limiter = new RateLimiter();

  constructor(
    private readonly io: RealtimeServer,
    private readonly deps: RealtimeDeps,
    private readonly graceMs: number,
  ) {}

  // ---------------------------------------------------------------- salas

  async createRoom(socket: RealtimeSocket, payload: unknown): Promise<RoomSessionResult> {
    this.consume(socket.id, 'room:create', RATE_RULES.roomCreate);
    const data = parseCreateRoom(payload);
    const userId = data.mode === 'online' ? this.requireUser(socket) : null;
    if (userId) {
      await this.assertUnlocked(userId, data.characterId);
    }
    this.assertCanEnter(socket, userId);

    const room = this.rooms.create(data.mode);
    const host = this.newMember(HOST_SEAT, sanitizeDisplayName(data.name, HOST_DEFAULT_NAME), data.characterId, userId);
    this.seatMember(room, host, socket);
    return { room: toRoomView(room, HOST_SEAT), sessionToken: host.token };
  }

  async joinRoom(socket: RealtimeSocket, payload: unknown): Promise<RoomSessionResult> {
    this.consume(socket.id, 'room:join', RATE_RULES.roomJoin);
    const data = parseJoinRoom(payload);
    const preview = this.requireRoom(data.code);
    const userId = preview.mode === 'online' ? this.requireUser(socket) : null;
    if (userId) {
      await this.assertUnlocked(userId, data.characterId);
    }

    // Tras los awaits se vuelve a leer todo el estado: pudo cambiar mientras tanto.
    const room = this.requireRoom(data.code);
    this.assertCanEnter(socket, userId);
    if (room.members[GUEST_SEAT]) {
      throw new RealtimeError('ROOM_FULL');
    }
    if (room.status !== 'waiting') {
      throw new RealtimeError('ROOM_NOT_WAITING');
    }

    const guest = this.newMember(GUEST_SEAT, sanitizeDisplayName(data.name, GUEST_DEFAULT_NAME), data.characterId, userId);
    this.seatMember(room, guest, socket);
    room.status = 'selecting';
    this.emitRoomState(room);
    return { room: toRoomView(room, GUEST_SEAT), sessionToken: guest.token };
  }

  rejoinRoom(socket: RealtimeSocket, payload: unknown): RoomSessionResult {
    this.consume(socket.id, 'room:rejoin', RATE_RULES.roomRejoin);
    const data = parseRejoinRoom(payload);
    const room = this.requireRoom(data.code);
    const userId = room.mode === 'online' ? this.requireUser(socket) : null;
    if (this.queue.findBySocket(socket.id)) {
      throw new RealtimeError('MATCHMAKING_ACTIVE');
    }
    if (socket.data.roomCode && socket.data.roomCode !== room.code) {
      throw new RealtimeError('ALREADY_IN_ROOM');
    }

    const member = userId ? findMemberByUser(room, userId) : findMemberByToken(room, data.sessionToken);
    if (!member) {
      throw new RealtimeError('NOT_IN_ROOM');
    }

    // Si el asiento seguía ocupado por otro socket (pestaña antigua), se desvincula.
    if (member.socketId && member.socketId !== socket.id) {
      this.unbindSocket(member.socketId, room.code);
    }
    clearGrace(member);
    member.socketId = socket.id;
    member.connected = true;
    socket.data.roomCode = room.code;
    socket.join(room.code);

    this.emitRoomState(room);
    if (room.battle) {
      socket.emit('battle:state', battleSnapshot(room.battle.state, member.seat));
    }
    return { room: toRoomView(room, member.seat), sessionToken: member.token };
  }

  async selectCharacter(socket: RealtimeSocket, payload: unknown): Promise<{ room: RoomView }> {
    const characterId = parseSelectCharacter(payload);
    const before = this.requireMembership(socket);
    if (before.member.userId) {
      await this.assertUnlocked(before.member.userId, characterId);
    }

    const { room, member } = this.requireMembership(socket);
    if (room.status !== 'waiting' && room.status !== 'selecting') {
      throw new RealtimeError('ROOM_NOT_WAITING');
    }
    member.characterId = characterId;
    member.ready = false;
    this.emitRoomState(room);
    return { room: toRoomView(room, member.seat) };
  }

  setReady(socket: RealtimeSocket, payload: unknown): { room: RoomView } {
    const ready = parseReady(payload);
    const { room, member } = this.requireMembership(socket);
    if (room.status !== 'selecting') {
      throw new RealtimeError('ROOM_NOT_WAITING');
    }
    if (ready && member.characterId === null) {
      throw new RealtimeError('NOT_READY');
    }
    member.ready = ready;
    this.emitRoomState(room);
    return { room: toRoomView(room, member.seat) };
  }

  startBattle(socket: RealtimeSocket): { room: RoomView } {
    const { room, member } = this.requireMembership(socket);
    if (member.seat !== HOST_SEAT) {
      throw new RealtimeError('NOT_HOST');
    }
    if (room.status !== 'selecting') {
      throw new RealtimeError('ROOM_NOT_WAITING');
    }
    const [host, guest] = room.members;
    if (!host || !guest) {
      throw new RealtimeError('NOT_READY', 'Falta el rival en la sala.');
    }
    if (!host.connected || !guest.connected) {
      throw new RealtimeError('NOT_READY', 'El rival no está conectado.');
    }
    if (!host.ready || !guest.ready || host.characterId === null || guest.characterId === null) {
      throw new RealtimeError('NOT_READY');
    }

    const seed = createSeed();
    let state: BattleState;
    try {
      state = createBattle(
        [
          { playerId: host.playerId, characterId: host.characterId },
          { playerId: guest.playerId, characterId: guest.characterId },
        ],
        seed,
      );
    } catch (error) {
      console.error('[realtime] no se pudo crear el combate:', summarizeError(error));
      throw internalError('No se pudo iniciar el combate.');
    }

    const online = room.mode === 'online';
    const session = createBattleSession(state, createId(), online);
    room.battle = session;
    room.status = 'battle';
    this.emitRoomState(room);
    this.emitBattleState(room);

    if (online && host.userId && guest.userId) {
      const participants = [
        { userId: host.userId, seat: HOST_SEAT, characterId: host.characterId },
        { userId: guest.userId, seat: GUEST_SEAT, characterId: guest.characterId },
      ] as const;
      this.enqueuePersistence(room, session, 'create', () =>
        this.deps.createOnlineMatch({ matchId: session.matchId, seed, participants: [...participants] }),
      );
    }
    return { room: toRoomView(room, HOST_SEAT) };
  }

  leaveRoom(socket: RealtimeSocket): Record<string, never> {
    const { room, member } = this.requireMembership(socket);
    this.removeMember(room, member, 'left');
    return {};
  }

  // ---------------------------------------------------------------- combate

  battleAction(socket: RealtimeSocket, payload: unknown): Record<string, never> {
    this.consume(socket.id, 'battle:action', RATE_RULES.battleAction);
    const action: BattleAction = parseBattleAction(payload);
    const { room, member } = this.requireMembership(socket);
    const session = room.battle;
    if (!session || room.status !== 'battle') {
      throw new RealtimeError('BATTLE_NOT_ACTIVE');
    }

    try {
      session.state = applyAction(session.state, member.seat, action);
    } catch (error) {
      if (error instanceof BattleError) {
        throw new RealtimeError(mapBattleError(error.code));
      }
      throw error;
    }

    if (session.state.status === 'finished') {
      this.finishBattle(room);
    } else {
      this.emitBattleState(room);
    }
    return {};
  }

  // ---------------------------------------------------------------- emparejamiento

  async joinMatchmaking(socket: RealtimeSocket, payload: unknown): Promise<{ status: MatchmakingStatus }> {
    this.consume(socket.id, 'matchmaking:join', RATE_RULES.matchmakingJoin);
    const userId = this.requireUser(socket);
    const characterId = parseMatchmakingJoin(payload);
    if (socket.data.roomCode) {
      throw new RealtimeError('ALREADY_IN_ROOM');
    }
    await this.assertUnlocked(userId, characterId);

    // Re-validación tras el await.
    if (socket.data.roomCode || this.rooms.roomOfUser(userId)) {
      throw new RealtimeError('ALREADY_IN_ROOM');
    }
    const queued = this.queue.findByUser(userId);
    if (queued) {
      if (queued.socketId !== socket.id) {
        throw new RealtimeError('MATCHMAKING_ACTIVE');
      }
      queued.characterId = characterId;
      return { status: 'searching' };
    }

    const opponent = this.takeOpponent();
    if (!opponent) {
      this.queue.push({ userId, socketId: socket.id, characterId });
      socket.emit('matchmaking:status', { status: 'searching' });
      return { status: 'searching' };
    }

    this.createMatch(opponent, { socket, userId, characterId });
    return { status: 'matched' };
  }

  cancelMatchmaking(socket: RealtimeSocket): { status: MatchmakingStatus } {
    this.queue.removeSocket(socket.id);
    socket.emit('matchmaking:status', { status: 'idle' });
    return { status: 'idle' };
  }

  // ---------------------------------------------------------------- ciclo de vida

  /** Desconexión: el asiento queda en gracia y el rival lo ve con connected=false. */
  handleDisconnect(socket: RealtimeSocket): void {
    this.limiter.forget(socket.id);
    this.queue.removeSocket(socket.id);
    const code = socket.data.roomCode;
    if (!code) {
      return;
    }
    const room = this.rooms.get(code);
    const member = room ? findMemberBySocket(room, socket.id) : undefined;
    if (!room || !member) {
      return;
    }
    member.connected = false;
    member.socketId = null;
    this.startGrace(room, member);
    this.emitRoomState(room);
  }

  dispose(): void {
    for (const room of this.rooms.all()) {
      for (const member of membersOf(room)) {
        clearGrace(member);
      }
    }
  }

  // ---------------------------------------------------------------- internos: validación

  private consume(socketId: string, action: string, rule: RateRule): void {
    if (!this.limiter.consume(`${socketId}:${action}`, rule)) {
      throw new RealtimeError('RATE_LIMITED');
    }
  }

  private requireUser(socket: RealtimeSocket): string {
    const userId = socket.data.userId;
    if (!userId) {
      throw new RealtimeError('AUTH_REQUIRED');
    }
    return userId;
  }

  private requireRoom(code: string): RoomRecord {
    const room = this.rooms.get(code);
    if (!room) {
      throw new RealtimeError('ROOM_NOT_FOUND');
    }
    return room;
  }

  private requireMembership(socket: RealtimeSocket): { room: RoomRecord; member: MemberRecord } {
    const code = socket.data.roomCode;
    const room = code ? this.rooms.get(code) : undefined;
    const member = room ? findMemberBySocket(room, socket.id) : undefined;
    if (!room || !member) {
      socket.data.roomCode = null;
      throw new RealtimeError('NOT_IN_ROOM');
    }
    return { room, member };
  }

  private assertCanEnter(socket: RealtimeSocket, userId: string | null): void {
    if (socket.data.roomCode) {
      throw new RealtimeError('ALREADY_IN_ROOM');
    }
    if (this.queue.findBySocket(socket.id)) {
      throw new RealtimeError('MATCHMAKING_ACTIVE');
    }
    if (userId) {
      if (this.queue.findByUser(userId)) {
        throw new RealtimeError('MATCHMAKING_ACTIVE');
      }
      if (this.rooms.roomOfUser(userId)) {
        throw new RealtimeError('ALREADY_IN_ROOM');
      }
    }
  }

  /** Solo para online: el personaje debe estar desbloqueado en la cuenta. */
  private async assertUnlocked(userId: string, characterId: string): Promise<void> {
    let unlocked: string[];
    try {
      unlocked = await this.deps.getUnlockedCharacterIdsForUser(userId);
    } catch (error) {
      this.logPersistenceError('progresión', error);
      throw internalError('No se pudo comprobar tus personajes.');
    }
    if (!unlocked.includes(characterId)) {
      throw new RealtimeError('CHARACTER_LOCKED');
    }
  }

  // ---------------------------------------------------------------- internos: miembros

  private newMember(seat: Seat, name: string, characterId: string, userId: string | null): MemberRecord {
    return {
      seat,
      playerId: createId(),
      token: createSessionToken(),
      userId,
      name,
      characterId,
      ready: false,
      connected: true,
      socketId: null,
      graceTimer: null,
    };
  }

  private seatMember(room: RoomRecord, member: MemberRecord, socket: RealtimeSocket): void {
    room.members[member.seat] = member;
    member.socketId = socket.id;
    member.connected = true;
    socket.data.roomCode = room.code;
    socket.join(room.code);
    if (member.userId) {
      this.rooms.bindUser(member.userId, room.code);
    }
  }

  /** Quita a un jugador de la sala. Si era una batalla activa, esa parte pierde por abandono o desconexión. */
  private removeMember(room: RoomRecord, member: MemberRecord, reason: RemovalReason): void {
    if (room.status === 'battle') {
      this.forfeitBattle(room, member.seat, reason === 'left' ? 'surrender' : 'disconnect');
    }
    clearGrace(member);
    room.members[member.seat] = null;
    if (member.socketId) {
      this.unbindSocket(member.socketId, room.code);
    }
    if (member.userId) {
      this.rooms.unbindUser(member.userId, room.code);
    }
    member.socketId = null;
    member.connected = false;

    const remaining = membersOf(room);
    if (remaining.length === 0) {
      this.rooms.delete(room);
      return;
    }
    if (member.seat === HOST_SEAT && (room.status === 'waiting' || room.status === 'selecting')) {
      this.closeRoom(room, reason === 'left' ? 'host_left' : 'host_disconnected');
      return;
    }
    if (room.status === 'selecting') {
      // El invitado se fue: la sala vuelve a esperar rival y el anfitrión debe volver a confirmar.
      room.status = 'waiting';
      for (const other of remaining) {
        other.ready = false;
      }
    }
    this.emitRoomState(room);
  }

  private closeRoom(room: RoomRecord, reason: string): void {
    for (const member of membersOf(room)) {
      clearGrace(member);
      if (member.socketId) {
        this.io.to(member.socketId).emit('room:closed', { code: room.code, reason });
        this.unbindSocket(member.socketId, room.code);
      }
      member.socketId = null;
      member.connected = false;
    }
    this.rooms.delete(room);
  }

  private unbindSocket(socketId: string, code: string): void {
    const socket = this.io.sockets.sockets.get(socketId);
    if (!socket) {
      return;
    }
    socket.leave(code);
    if (socket.data.roomCode === code) {
      socket.data.roomCode = null;
    }
  }

  private startGrace(room: RoomRecord, member: MemberRecord): void {
    clearGrace(member);
    const timer = setTimeout(() => {
      member.graceTimer = null;
      this.onGraceExpired(room, member);
    }, this.graceMs);
    timer.unref();
    member.graceTimer = timer;
  }

  private onGraceExpired(room: RoomRecord, member: MemberRecord): void {
    if (member.connected || room.members[member.seat] !== member) {
      return;
    }
    this.removeMember(room, member, 'disconnected');
  }

  // ---------------------------------------------------------------- internos: combate

  private forfeitBattle(room: RoomRecord, seat: Seat, reason: 'surrender' | 'disconnect'): void {
    const session = room.battle;
    if (!session || session.state.status !== 'active') {
      return;
    }
    session.state = forfeit(session.state, seat, reason);
    this.finishBattle(room);
  }

  private finishBattle(room: RoomRecord): void {
    const session = room.battle;
    if (!session) {
      return;
    }
    room.status = 'finished';
    this.emitBattleState(room);
    this.emitRoomState(room);

    if (session.online) {
      const state = session.state;
      this.enqueuePersistence(room, session, 'finish', () =>
        this.deps.finishOnlineMatch({
          matchId: session.matchId,
          winnerSeat: state.winnerSeat,
          reason: finishReasonOf(state),
        }),
      );
    }
  }

  /**
   * Persistencia fuera del camino crítico: la batalla no espera a la base de datos.
   * Un fallo se registra sin detalles y se notifica como INTERNAL_ERROR.
   */
  private enqueuePersistence(
    room: RoomRecord,
    session: BattleSession,
    label: 'create' | 'finish',
    run: () => Promise<unknown>,
  ): void {
    session.persistence = session.persistence.then(async () => {
      if (label === 'finish' && session.persistenceBroken) {
        return;
      }
      try {
        await run();
      } catch (error) {
        session.persistenceBroken = true;
        this.logPersistenceError(`partida ${session.matchId} (${label})`, error);
        this.notifyMembers(room, { code: 'INTERNAL_ERROR', message: PERSISTENCE_ERROR_MESSAGE });
      }
    });
  }

  private logPersistenceError(context: string, error: unknown): void {
    console.error(`[realtime] fallo de persistencia en ${context} (${summarizeError(error)})`);
  }

  // ---------------------------------------------------------------- internos: emparejamiento

  private takeOpponent(): { entry: QueueEntry; socket: RealtimeSocket } | undefined {
    for (let entry = this.queue.shift(); entry; entry = this.queue.shift()) {
      const socket = this.io.sockets.sockets.get(entry.socketId);
      if (socket) {
        return { entry, socket };
      }
    }
    return undefined;
  }

  private createMatch(
    opponent: { entry: QueueEntry; socket: RealtimeSocket },
    joiner: { socket: RealtimeSocket; userId: string; characterId: string },
  ): void {
    const room = this.rooms.create('online');
    room.status = 'selecting';
    const host = this.newMember(HOST_SEAT, HOST_DEFAULT_NAME, opponent.entry.characterId, opponent.entry.userId);
    this.seatMember(room, host, opponent.socket);
    const guest = this.newMember(GUEST_SEAT, GUEST_DEFAULT_NAME, joiner.characterId, joiner.userId);
    this.seatMember(room, guest, joiner.socket);

    opponent.socket.emit('matchmaking:status', { status: 'matched', code: room.code });
    joiner.socket.emit('matchmaking:status', { status: 'matched', code: room.code });
    this.emitRoomState(room);
  }

  // ---------------------------------------------------------------- internos: emisión

  private emitRoomState(room: RoomRecord): void {
    for (const member of membersOf(room)) {
      if (member.connected && member.socketId) {
        this.io.to(member.socketId).emit('room:state', toRoomView(room, member.seat));
      }
    }
  }

  private emitBattleState(room: RoomRecord): void {
    const session = room.battle;
    if (!session) {
      return;
    }
    for (const member of membersOf(room)) {
      if (member.connected && member.socketId) {
        this.io.to(member.socketId).emit('battle:state', battleSnapshot(session.state, member.seat));
      }
    }
  }

  private notifyMembers(room: RoomRecord, error: GameError): void {
    for (const member of membersOf(room)) {
      if (member.connected && member.socketId) {
        this.io.to(member.socketId).emit('error:game', error);
      }
    }
  }
}
