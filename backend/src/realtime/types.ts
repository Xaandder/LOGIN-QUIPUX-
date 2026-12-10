import type {
  BattleState,
  ClientToServerEvents,
  RoomMode,
  RoomStatus,
  Seat,
  ServerToClientEvents,
} from '@obp/shared';
import type { Server, Socket } from 'socket.io';

export type InterServerEvents = Record<string, never>;

export interface SocketData {
  /** Usuario de la cookie obp_session validada en el handshake. Nunca lo envía el cliente. */
  userId: string | null;
  /** Código de la sala a la que está unido este socket, o null. */
  roomCode: string | null;
}

export type RealtimeSocket = Socket<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;
export type RealtimeServer = Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;

export type FinishReason = 'ko' | 'timeout' | 'surrender' | 'disconnect';

export interface OnlineParticipant {
  userId: string;
  seat: Seat;
  characterId: string;
}

export interface CreateOnlineMatchInput {
  matchId: string;
  seed: number;
  participants: OnlineParticipant[];
}

export interface FinishOnlineMatchInput {
  matchId: string;
  winnerSeat: Seat | null;
  reason: FinishReason;
}

/** Dependencias externas del realtime. Se inyectan para poder probarlo sin base de datos. */
export interface RealtimeDeps {
  getSessionUserId(cookieHeader: string | undefined): string | null;
  getUnlockedCharacterIdsForUser(userId: string): Promise<string[]>;
  createOnlineMatch(input: CreateOnlineMatchInput): Promise<void>;
  finishOnlineMatch(input: FinishOnlineMatchInput): Promise<boolean>;
}

export interface RealtimeOptions {
  corsOrigins: string[];
  /** Tiempo de gracia tras una desconexión, en milisegundos. Por defecto 60 000. */
  reconnectGraceMs?: number;
}

export interface MemberRecord {
  seat: Seat;
  /** Identificador no secreto que usa el motor de combate. Nunca es el token. */
  playerId: string;
  /** Token de sesión de la sala (Wi-Fi lo valida; online lo identifica el userId). */
  token: string;
  userId: string | null;
  name: string;
  characterId: string | null;
  ready: boolean;
  connected: boolean;
  socketId: string | null;
  graceTimer: ReturnType<typeof setTimeout> | null;
}

export interface BattleSession {
  matchId: string;
  state: BattleState;
  online: boolean;
  /** Cola de operaciones de persistencia: garantiza el orden create → finish. */
  persistence: Promise<void>;
  /** true si la persistencia falló; en ese caso no se intenta cerrar el registro. */
  persistenceBroken: boolean;
}

export interface RoomRecord {
  code: string;
  mode: RoomMode;
  status: RoomStatus;
  /** Siempre el asiento 0 (anfitrión) y el 1 (invitado). */
  members: [MemberRecord | null, MemberRecord | null];
  battle: BattleSession | null;
}
