import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import type { ApiError } from '@obp/shared';
import { config } from './config.js';
import { rateLimit, requireTrustedOrigin, securityHeaders } from './auth/middleware.js';
import { authRouter } from './routes/auth.routes.js';
import { charactersRouter } from './routes/characters.routes.js';
import { healthRouter } from './routes/health.routes.js';
import { meRouter } from './routes/me.routes.js';

/** body-parser marca el rechazo por tamaño con type 'entity.too.large' y status 413. */
function isPayloadTooLarge(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }
  const candidate = error as { type?: unknown; status?: unknown };
  return candidate.type === 'entity.too.large' || candidate.status === 413;
}

export function createApp(): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(securityHeaders);
  app.use(
    cors({
      origin: config.corsOrigins,
      credentials: true,
      methods: ['GET', 'POST', 'OPTIONS'],
    }),
  );
  app.use(express.json({ limit: '32kb' }));
  app.use(rateLimit);
  app.use(requireTrustedOrigin);

  app.use('/api', healthRouter);
  app.use('/api', charactersRouter);
  app.use('/api/auth', authRouter);
  app.use('/api', meRouter);

  app.use('/api', (_req, res) => {
    const body: ApiError = { error: 'NOT_FOUND', message: 'Ruta no encontrada.' };
    res.status(404).json(body);
  });

  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (error instanceof SyntaxError) {
      const body: ApiError = { error: 'INVALID_JSON', message: 'El cuerpo JSON no es válido.' };
      res.status(400).json(body);
      return;
    }
    // Cuerpo demasiado grande (body-parser): es un error del cliente, no del servidor; no se registra.
    if (isPayloadTooLarge(error)) {
      const body: ApiError = {
        error: 'PAYLOAD_TOO_LARGE',
        message: 'El cuerpo de la petición supera el tamaño máximo permitido.',
      };
      res.status(413).json(body);
      return;
    }
    console.error('[api] error no controlado:', error instanceof Error ? error.message : 'error');
    const body: ApiError = { error: 'INTERNAL_ERROR', message: 'Error interno del servidor.' };
    res.status(500).json(body);
  });

  return app;
}
