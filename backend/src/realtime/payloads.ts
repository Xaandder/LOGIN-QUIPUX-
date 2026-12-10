import { getCharacter, isBattleAction, isRoomCode, type BattleAction, type RoomMode } from '@obp/shared';
import { RealtimeError } from './errors.js';

const MAX_ID_LENGTH = 64;
const MAX_TOKEN_LENGTH = 128;

/**
 * Todas las entradas del cliente son datos no confiables. Estas funciones solo
 * comprueban forma y catálogo; el estado (sala, turno, desbloqueo) lo valida el servicio.
 */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function invalidPayload(): RealtimeError {
  return new RealtimeError('INVALID_PAYLOAD');
}

export function parseCharacterId(value: unknown): string {
  if (typeof value !== 'string' || value.length === 0 || value.length > MAX_ID_LENGTH) {
    throw invalidPayload();
  }
  if (!getCharacter(value)) {
    throw new RealtimeError('UNKNOWN_CHARACTER');
  }
  return value;
}

export function parseRoomCode(value: unknown): string {
  if (!isRoomCode(value)) {
    throw invalidPayload();
  }
  return value;
}

export interface CreateRoomInput {
  mode: RoomMode;
  characterId: string;
  name: unknown;
}

export function parseCreateRoom(payload: unknown): CreateRoomInput {
  if (!isRecord(payload)) {
    throw invalidPayload();
  }
  const { mode, characterId, name } = payload;
  if (mode !== 'wifi' && mode !== 'online') {
    throw invalidPayload();
  }
  return { mode, characterId: parseCharacterId(characterId), name };
}

export interface JoinRoomInput {
  code: string;
  characterId: string;
  name: unknown;
}

export function parseJoinRoom(payload: unknown): JoinRoomInput {
  if (!isRecord(payload)) {
    throw invalidPayload();
  }
  return {
    code: parseRoomCode(payload.code),
    characterId: parseCharacterId(payload.characterId),
    name: payload.name,
  };
}

export interface RejoinRoomInput {
  code: string;
  /** Vacío en online (la identidad es el userId de la sesión). */
  sessionToken: string;
}

export function parseRejoinRoom(payload: unknown): RejoinRoomInput {
  if (!isRecord(payload) || typeof payload.sessionToken !== 'string') {
    throw invalidPayload();
  }
  if (payload.sessionToken.length > MAX_TOKEN_LENGTH) {
    throw invalidPayload();
  }
  return { code: parseRoomCode(payload.code), sessionToken: payload.sessionToken };
}

export function parseSelectCharacter(payload: unknown): string {
  if (!isRecord(payload)) {
    throw invalidPayload();
  }
  return parseCharacterId(payload.characterId);
}

export function parseReady(payload: unknown): boolean {
  if (!isRecord(payload) || typeof payload.ready !== 'boolean') {
    throw invalidPayload();
  }
  return payload.ready;
}

export function parseMatchmakingJoin(payload: unknown): string {
  return parseSelectCharacter(payload);
}

/** Reconstruye la acción solo con los campos permitidos; cualquier otro dato se descarta. */
export function parseBattleAction(payload: unknown): BattleAction {
  if (!isBattleAction(payload)) {
    throw invalidPayload();
  }
  if (payload.type === 'skill') {
    return { type: 'skill', skillId: payload.skillId };
  }
  return payload.type === 'ultimate' ? { type: 'ultimate' } : { type: 'basic' };
}
