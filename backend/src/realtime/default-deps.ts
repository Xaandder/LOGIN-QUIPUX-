import { getSessionUserId } from '../auth/session.js';
import { createOnlineMatch, finishOnlineMatch } from '../persistence/matches.js';
import { getUnlockedCharacterIdsForUser } from '../persistence/progression.js';
import type { RealtimeDeps } from './types.js';

/** Dependencias reales del servidor. Si no hay DATABASE_URL, la persistencia lanza error y el realtime lo registra. */
export const defaultRealtimeDeps: RealtimeDeps = {
  getSessionUserId,
  getUnlockedCharacterIdsForUser,
  createOnlineMatch,
  finishOnlineMatch,
};
