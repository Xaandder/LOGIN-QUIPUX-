import { randomBytes, randomInt, randomUUID } from 'node:crypto';

/**
 * Mismo conjunto de caracteres que `isRoomCode` (A-H, J-N, P-Z, 2-9): sin I, O, 0 ni 1
 * para evitar confusiones al leer el código en voz alta.
 */
const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_LENGTH = 6;

/** Código de sala de 6 caracteres generado con un generador criptográfico. */
export function createRoomCode(): string {
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i += 1) {
    code += ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)];
  }
  return code;
}

/** Token de sesión de sala aleatorio (256 bits). Solo viaja en el ack de creación/unión/reconexión. */
export function createSessionToken(): string {
  return randomBytes(32).toString('base64url');
}

/** Semilla del combate (entero positivo de 31 bits). */
export function createSeed(): number {
  return randomInt(1, 0x7fffffff);
}

export function createId(): string {
  return randomUUID();
}
