import type { BattleAction } from './types.js';

/** Comprueba la forma de una acción recibida desde un cliente (dato no confiable). */
export function isBattleAction(value: unknown): value is BattleAction {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as { type?: unknown; skillId?: unknown };
  if (candidate.type === 'basic' || candidate.type === 'ultimate') {
    return true;
  }
  return (
    candidate.type === 'skill' &&
    typeof candidate.skillId === 'string' &&
    candidate.skillId.length > 0 &&
    candidate.skillId.length <= 64
  );
}

export function isRoomCode(value: unknown): value is string {
  return typeof value === 'string' && /^[A-HJ-NP-Z2-9]{6}$/.test(value);
}

export function sanitizeDisplayName(value: unknown, fallback: string): string {
  if (typeof value !== 'string') {
    return fallback;
  }
  const trimmed = value.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 24);
  return trimmed.length > 0 ? trimmed : fallback;
}
