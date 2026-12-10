import { Router, type Response } from 'express';
import type { ApiError, MatchHistoryResponse, MeResponse } from '@obp/shared';
import { authUserId, requireAuth } from '../auth/middleware.js';
import { listMatchHistory, findMe } from '../persistence/users.js';

export const meRouter = Router();

function internalError(res: Response): void {
  const body: ApiError = { error: 'INTERNAL_ERROR', message: 'No se pudo completar la operación.' };
  res.status(500).json(body);
}

meRouter.get('/me', requireAuth, async (_req, res) => {
  try {
    const userId = authUserId(res);
    const me = await findMe(userId);
    if (!me) {
      const body: ApiError = { error: 'UNAUTHENTICATED', message: 'La sesión ya no es válida.' };
      res.status(401).json(body);
      return;
    }
    res.json(me satisfies MeResponse);
  } catch (error) {
    console.error('[api] GET /api/me:', error instanceof Error ? error.message : 'error');
    internalError(res);
  }
});

meRouter.get('/me/matches', requireAuth, async (_req, res) => {
  try {
    const userId = authUserId(res);
    const matches = await listMatchHistory(userId);
    const body: MatchHistoryResponse = { matches };
    res.json(body);
  } catch (error) {
    console.error('[api] GET /api/me/matches:', error instanceof Error ? error.message : 'error');
    internalError(res);
  }
});
