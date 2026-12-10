/**
 * Contrato de comunicación Socket.IO entre el cliente Angular y el servidor.
 * Lo usan backend (src/realtime) y frontend (core/realtime). Cambios aquí afectan a ambos.
 */
import type { LegalAction } from './engine/battle.js';
import type { BattleAction, PublicBattleState, Seat } from './types.js';

export type RoomMode = 'wifi' | 'online';

/** waiting: esperando rival · selecting: eligiendo personaje y listos · battle: en combate · finished: terminada */
export type RoomStatus = 'waiting' | 'selecting' | 'battle' | 'finished';

export interface RoomPlayerView {
  seat: Seat;
  name: string;
  characterId: string | null;
  ready: boolean;
  connected: boolean;
}

export interface RoomView {
  code: string;
  mode: RoomMode;
  status: RoomStatus;
  players: RoomPlayerView[];
  hostSeat: Seat;
  /** Asiento del destinatario de este mensaje. */
  mySeat: Seat;
}

export interface RoomSessionResult {
  room: RoomView;
  /** Token para reconectarse a la sala. Guardar solo en sessionStorage del navegador. */
  sessionToken: string;
}

export type GameErrorCode =
  | 'INVALID_PAYLOAD'
  | 'ROOM_NOT_FOUND'
  | 'ROOM_FULL'
  | 'ROOM_NOT_WAITING'
  | 'NOT_IN_ROOM'
  | 'ALREADY_IN_ROOM'
  | 'NOT_HOST'
  | 'NOT_READY'
  | 'UNKNOWN_CHARACTER'
  | 'CHARACTER_LOCKED'
  | 'BATTLE_NOT_ACTIVE'
  | 'NOT_YOUR_TURN'
  | 'INVALID_ACTION'
  | 'NOT_ENOUGH_ENERGY'
  | 'AUTH_REQUIRED'
  | 'MATCHMAKING_ACTIVE'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR';

export interface GameError {
  code: GameErrorCode;
  message: string;
}

export type Ack<T> = { ok: true; data: T } | { ok: false; error: GameError };

export interface CreateRoomPayload {
  mode: RoomMode;
  characterId: string;
  name?: string;
}

export interface JoinRoomPayload {
  code: string;
  characterId: string;
  name?: string;
}

export interface RejoinRoomPayload {
  code: string;
  sessionToken: string;
}

export interface SelectCharacterPayload {
  characterId: string;
}

export interface ReadyPayload {
  ready: boolean;
}

export interface MatchmakingJoinPayload {
  characterId: string;
}

export interface BattleSnapshot {
  battle: PublicBattleState;
  mySeat: Seat;
  yourTurn: boolean;
  legalActions: LegalAction[];
}

export type MatchmakingStatus = 'idle' | 'searching' | 'matched';

export interface ClientToServerEvents {
  'room:create': (payload: CreateRoomPayload, ack: (res: Ack<RoomSessionResult>) => void) => void;
  'room:join': (payload: JoinRoomPayload, ack: (res: Ack<RoomSessionResult>) => void) => void;
  'room:rejoin': (payload: RejoinRoomPayload, ack: (res: Ack<RoomSessionResult>) => void) => void;
  'room:select-character': (payload: SelectCharacterPayload, ack: (res: Ack<{ room: RoomView }>) => void) => void;
  'room:ready': (payload: ReadyPayload, ack: (res: Ack<{ room: RoomView }>) => void) => void;
  'room:start': (ack: (res: Ack<{ room: RoomView }>) => void) => void;
  'room:leave': (ack: (res: Ack<Record<string, never>>) => void) => void;
  'battle:action': (payload: BattleAction, ack: (res: Ack<Record<string, never>>) => void) => void;
  'matchmaking:join': (payload: MatchmakingJoinPayload, ack: (res: Ack<{ status: MatchmakingStatus }>) => void) => void;
  'matchmaking:cancel': (ack: (res: Ack<{ status: MatchmakingStatus }>) => void) => void;
}

export interface ServerToClientEvents {
  'server:welcome': (data: { socketId: string; message: string }) => void;
  'room:state': (room: RoomView) => void;
  'room:closed': (data: { code: string; reason: string }) => void;
  'battle:state': (snapshot: BattleSnapshot) => void;
  'matchmaking:status': (data: { status: MatchmakingStatus; code?: string }) => void;
  'error:game': (error: GameError) => void;
}
