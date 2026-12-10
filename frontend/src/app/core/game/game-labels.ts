import {
  HAKI,
  STATUSES,
  type Archetype,
  type Element,
  type FruitCategory,
  type GameError,
  type GameErrorCode,
  type MatchResultDto,
  type SkillKind,
  type StatusId,
} from '@obp/shared';

export const ELEMENT_LABELS: Readonly<Record<Element, string>> = {
  fisico: 'Físico',
  fuego: 'Fuego',
  hielo: 'Hielo',
  rayo: 'Rayo',
  arena: 'Arena',
  oscuridad: 'Oscuridad',
};

export const ARCHETYPE_LABELS: Readonly<Record<Archetype, string>> = {
  espadachin: 'Espadachín',
  luchador: 'Luchador',
  estratega: 'Estratega',
  tirador: 'Tirador',
};

export const SKILL_KIND_LABELS: Readonly<Record<SkillKind, string>> = {
  basico: 'Básico',
  especial: 'Especial',
  definitiva: 'Definitiva',
};

export const FRUIT_CATEGORY_LABELS: Readonly<Record<FruitCategory, string>> = {
  paramecia: 'Paramecia',
  zoan: 'Zoan',
  logia: 'Logia',
};

export const MATCH_RESULT_LABELS: Readonly<Record<MatchResultDto, string>> = {
  win: 'Victoria',
  loss: 'Derrota',
  draw: 'Empate',
  abandoned: 'Abandonada',
};

const GAME_ERROR_LABELS: Readonly<Record<GameErrorCode, string>> = {
  INVALID_PAYLOAD: 'Los datos enviados no son válidos.',
  ROOM_NOT_FOUND: 'No existe ninguna sala con ese código.',
  ROOM_FULL: 'La sala ya está completa.',
  ROOM_NOT_WAITING: 'La sala ya no admite nuevos jugadores.',
  NOT_IN_ROOM: 'No estás en ninguna sala.',
  ALREADY_IN_ROOM: 'Ya estás en una sala.',
  NOT_HOST: 'Solo el anfitrión puede hacer esto.',
  NOT_READY: 'Ambos jugadores deben estar listos.',
  UNKNOWN_CHARACTER: 'Ese personaje no existe.',
  CHARACTER_LOCKED: 'Ese personaje todavía está bloqueado.',
  BATTLE_NOT_ACTIVE: 'No hay un combate activo.',
  NOT_YOUR_TURN: 'No es tu turno.',
  INVALID_ACTION: 'La acción no es válida.',
  NOT_ENOUGH_ENERGY: 'Energía insuficiente para esa acción.',
  AUTH_REQUIRED: 'Necesitas iniciar sesión para jugar online.',
  MATCHMAKING_ACTIVE: 'Ya estás buscando partida.',
  RATE_LIMITED: 'Demasiadas acciones seguidas. Espera un momento.',
  INTERNAL_ERROR: 'Error interno del servidor.',
};

const END_REASON_LABELS: Readonly<Record<'ko' | 'timeout' | 'surrender' | 'disconnect', string>> = {
  ko: 'Un combatiente queda fuera de combate.',
  timeout: 'Se agota el límite de turnos: gana quien tenga más vida.',
  surrender: 'Uno de los jugadores se ha rendido.',
  disconnect: 'Un jugador se ha desconectado.',
};

export function elementLabel(element: Element): string {
  return ELEMENT_LABELS[element];
}

export function statusName(id: StatusId): string {
  return STATUSES[id].name;
}

export function hakiName(id: keyof typeof HAKI): string {
  return HAKI[id].name;
}

export function endReasonLabel(reason: 'ko' | 'timeout' | 'surrender' | 'disconnect'): string {
  return END_REASON_LABELS[reason];
}

/** Traduce un error del servidor de partidas a un texto para el jugador. */
export function gameErrorMessage(error: GameError): string {
  return GAME_ERROR_LABELS[error.code] ?? error.message;
}
