import type { GameError, GameErrorCode } from '@obp/shared';

const DEFAULT_MESSAGES: Record<GameErrorCode, string> = {
  INVALID_PAYLOAD: 'Datos de la solicitud no válidos.',
  ROOM_NOT_FOUND: 'No existe ninguna sala con ese código.',
  ROOM_FULL: 'La sala ya está completa.',
  ROOM_NOT_WAITING: 'La sala no admite esta acción en su estado actual.',
  NOT_IN_ROOM: 'No perteneces a esta sala.',
  ALREADY_IN_ROOM: 'Ya estás en una sala.',
  NOT_HOST: 'Solo el anfitrión puede iniciar la partida.',
  NOT_READY: 'Ambos jugadores deben tener personaje y estar listos.',
  UNKNOWN_CHARACTER: 'Personaje desconocido.',
  CHARACTER_LOCKED: 'Ese personaje todavía no está desbloqueado.',
  BATTLE_NOT_ACTIVE: 'No hay ninguna batalla activa.',
  NOT_YOUR_TURN: 'No es tu turno.',
  INVALID_ACTION: 'Acción no válida.',
  NOT_ENOUGH_ENERGY: 'Energía insuficiente para esa acción.',
  AUTH_REQUIRED: 'Necesitas iniciar sesión para jugar online.',
  MATCHMAKING_ACTIVE: 'Ya estás buscando partida.',
  RATE_LIMITED: 'Demasiadas solicitudes seguidas. Espera un momento.',
  INTERNAL_ERROR: 'Error interno del servidor.',
};

/** Error de dominio que se convierte en un GameError tipado para el cliente. */
export class RealtimeError extends Error {
  readonly code: GameErrorCode;

  constructor(code: GameErrorCode, message: string = DEFAULT_MESSAGES[code]) {
    super(message);
    this.name = 'RealtimeError';
    this.code = code;
  }
}

/**
 * Resumen seguro para los logs: solo `name` y `message`, nunca la pila (rutas internas) ni
 * el objeto completo. Mismo criterio que `auth.routes.ts`.
 */
export function summarizeError(error: unknown): string {
  return error instanceof Error ? `${error.name}: ${error.message}` : 'error desconocido';
}

/** Convierte cualquier error en un GameError seguro. Los errores inesperados no exponen detalles. */
export function toGameError(error: unknown): GameError {
  if (error instanceof RealtimeError) {
    return { code: error.code, message: error.message };
  }
  console.error('[realtime] error no controlado:', summarizeError(error));
  return { code: 'INTERNAL_ERROR', message: DEFAULT_MESSAGES.INTERNAL_ERROR };
}

export function internalError(message: string): RealtimeError {
  return new RealtimeError('INTERNAL_ERROR', message);
}
