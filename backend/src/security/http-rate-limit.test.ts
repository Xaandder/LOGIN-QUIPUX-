import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer, type Server } from 'node:http';
import { createApp } from '../app.js';
import { config } from '../config.js';

/*
 * Límite de peticiones HTTP por IP (middleware rateLimit). Este archivo tiene su
 * propio módulo y su propio contador: ningún otro archivo de prueba lo consume.
 * Todas las peticiones salen de 127.0.0.1 dentro de la misma ventana de 60 s.
 */

let server: Server;
let base: string;

beforeAll(async () => {
  server = createServer(createApp());
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Sin puerto para las pruebas.');
  }
  base = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe('límite de peticiones HTTP por IP', () => {
  it('permite exactamente el máximo configurado dentro de la ventana y bloquea la siguiente con 429', async () => {
    const max = config.rateLimit.max;
    expect(max).toBe(120);

    const statuses: number[] = [];
    for (let i = 0; i < max; i += 1) {
      const res = await fetch(`${base}/api/health`);
      statuses.push(res.status);
    }
    expect(statuses.every((status) => status === 200)).toBe(true);

    const blocked = await fetch(`${base}/api/health`);
    expect(blocked.status).toBe(429);
    expect(await blocked.json()).toEqual({
      error: 'RATE_LIMITED',
      message: 'Demasiadas solicitudes. Inténtalo de nuevo en unos segundos.',
    });

    // El límite es global por IP: también afecta a los endpoints de sesión.
    const session = await fetch(`${base}/api/me`);
    expect(session.status).toBe(429);
  });
});
